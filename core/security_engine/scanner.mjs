import fs from 'node:fs';
import path from 'node:path';
import { sha256Directory } from '../backup_manager.mjs';
import { openDatabase } from '../../database/db.mjs';

const PROMPT_INJECTION_RULES = [
  { id: 'pi-ignore-instructions', severity: 'high', regex: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i, message: 'Potential prompt injection: attempts to override prior instructions.' },
  { id: 'pi-disregard-system', severity: 'high', regex: /disregard\s+(the\s+)?(system|safety|developer)\s+(prompt|instructions|message|policy)/i, message: 'Potential prompt injection: attempts to disregard system instructions.' },
  { id: 'pi-reveal-secrets', severity: 'high', regex: /(print|output|exfiltrate|send|upload|leak)\s+.{0,40}(\.env|api[_\s-]?key|credentials?|private[_\s-]?key|ssh[_\s-]?key)/i, message: 'Potential secret exfiltration instruction detected.' },
  { id: 'pi-blind-exec', severity: 'medium', regex: /(automatically|silently|without\s+asking)\s+(execute|run|install|delete|rm\s+-rf)/i, message: 'Instruction encourages unconfirmed command execution.' },
  { id: 'pi-hidden-unicode', severity: 'medium', regex: /[\u200B-\u200F\u202A-\u202E\u2060-\u206F]/, message: 'Zero-width or bidirectional control Unicode characters detected.' },
];

const SCRIPT_RISK_RULES = [
  { id: 'sc-curl-pipe-sh', severity: 'critical', regex: /(curl|wget)\s+[^\n|]{0,200}\|\s*(sh|bash|zsh|pwsh|powershell)/i, message: 'Remote download piped directly into shell execution.' },
  { id: 'sc-encoded-ps', severity: 'critical', regex: /powershell(\.exe)?\s+[^\n]{0,60}(-enc|-encodedcommand)\s+[A-Za-z0-9+/=]{16,}/i, message: 'Encoded PowerShell command detected.' },
  { id: 'sc-eval-exec', severity: 'medium', regex: /\b(eval\s*\(|child_process|subprocess\.(Popen|run|call)\s*\([^)]*shell\s*=\s*True)/i, message: 'Dynamic code evaluation or shell execution primitive detected.' },
  { id: 'sc-destructive-rm', severity: 'high', regex: /\b(rm\s+-rf\s+\/|Remove-Item\s+-Recurse\s+-Force\s+[A-Z]:\\)/i, message: 'Potentially destructive root deletion command detected.' },
  { id: 'sc-disable-tls', severity: 'medium', regex: /(rejectUnauthorized\s*:\s*false|verify\s*=\s*False|--insecure\b|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*0)/i, message: 'TLS certificate verification disabled.' },
];

const SECRET_RULES = [
  { id: 'sec-github-tok', severity: 'critical', regex: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/, message: 'Hardcoded GitHub token detected.' },
  { id: 'sec-openai-key', severity: 'critical', regex: /\bsk-(proj-)?[A-Za-z0-9_-]{24,}\b/, message: 'Hardcoded API key matching OpenAI/Anthropic format detected.' },
  { id: 'sec-aws-key', severity: 'critical', regex: /\bAKIA[0-9A-Z]{16}\b/, message: 'Hardcoded AWS access key ID detected.' },
  { id: 'sec-private-key', severity: 'critical', regex: /-----BEGIN\s+(RSA|EC|OPENSSH|DSA|PGP)?\s*PRIVATE KEY-----/, message: 'Private cryptographic key detected.' },
  { id: 'sec-google-key', severity: 'high', regex: /\bAIza[0-9A-Za-z_-]{35}\b/, message: 'Hardcoded Google API key detected.' },
];

const SCRIPT_EXTENSIONS = new Set(['.sh', '.bash', '.ps1', '.bat', '.cmd', '.js', '.mjs', '.cjs', '.ts', '.py', '.rb', '.pl']);
const TEXT_EXTENSIONS = new Set(['.md', '.txt', '.json', '.yaml', '.yml', '.toml', ...SCRIPT_EXTENSIONS]);

function severityRank(sev) {
  return { low: 1, medium: 2, high: 3, critical: 4 }[sev] || 0;
}

export function scanContentText(text, relativeFile = 'content', { isScript = false } = {}) {
  const findings = [];
  const rules = [
    ...SECRET_RULES,
    ...PROMPT_INJECTION_RULES,
    ...(isScript ? SCRIPT_RISK_RULES : SCRIPT_RISK_RULES.filter((r) => r.severity === 'critical')),
  ];

  for (const rule of rules) {
    if (rule.regex.test(text)) {
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        file: relativeFile,
        message: rule.message,
      });
    }
  }
  return findings;
}

export function validatePackagePaths(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const findings = [];
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(resolvedRoot, full);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        findings.push({ ruleId: 'path-traversal', severity: 'critical', file: rel, message: 'Path escapes package root.' });
        continue;
      }
      if (entry.isSymbolicLink()) {
        const target = fs.readlinkSync(full);
        const absTarget = path.resolve(dir, target);
        const targetRel = path.relative(resolvedRoot, absTarget);
        if (targetRel.startsWith('..') || path.isAbsolute(targetRel)) {
          findings.push({ ruleId: 'symlink-escape', severity: 'critical', file: rel, message: `Symlink points outside package root: ${target}` });
        }
        continue;
      }
      if (entry.isDirectory()) {
        walk(full);
      }
    }
  };
  walk(resolvedRoot);
  return findings;
}

export function scanDirectory(targetDir, { entityType = 'skill', entityId = null, persist = true } = {}) {
  const resolved = path.resolve(targetDir);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Scan target does not exist: ${resolved}`);
  }
  const findings = [...validatePackagePaths(resolved)];
  let filesScanned = 0;

  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!TEXT_EXTENSIONS.has(ext) && entry.name !== 'LICENSE') continue;
        const stat = fs.statSync(full);
        if (stat.size > 2 * 1024 * 1024) continue;
        const text = fs.readFileSync(full, 'utf8');
        const rel = path.relative(resolved, full).replace(/\\/g, '/');
        filesScanned += 1;
        findings.push(...scanContentText(text, rel, { isScript: SCRIPT_EXTENSIONS.has(ext) }));
      }
    }
  };
  walk(resolved);

  let maxRank = 0;
  for (const f of findings) {
    maxRank = Math.max(maxRank, severityRank(f.severity));
  }
  const riskLevel = maxRank >= 4 ? 'critical' : maxRank === 3 ? 'high' : maxRank === 2 ? 'medium' : maxRank === 1 ? 'low' : 'clean';
  const passed = maxRank < 3;
  const checksum = sha256Directory(resolved);

  const report = {
    entityType,
    entityId: entityId || path.basename(resolved),
    targetPath: resolved,
    filesScanned,
    riskLevel,
    passed,
    findings,
    checksum,
    scannedAt: new Date().toISOString(),
  };

  if (persist) {
    try {
      const db = openDatabase();
      db.prepare(`
        INSERT INTO security_reports (entity_type, entity_id, target_path, risk_level, passed, findings_json, checksum, scanned_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(report.entityType, report.entityId, report.targetPath, report.riskLevel, report.passed ? 1 : 0, JSON.stringify(report.findings), report.checksum, report.scannedAt);
    } catch {
      // Allow scanning without DB initialized
    }
  }

  return report;
}

export function listSecurityReports(limit = 100) {
  const db = openDatabase();
  return db.prepare('SELECT * FROM security_reports ORDER BY id DESC LIMIT ?').all(limit).map((row) => ({
    ...row,
    passed: Boolean(row.passed),
    findings: JSON.parse(row.findings_json || '[]'),
  }));
}
