import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readJsonSafe, writeJsonAtomic } from '../core/config_manager.mjs';

const SKILLS_ROOT = path.resolve('marketplace/skills');
const INDEX_PATH = path.join(SKILLS_ROOT, '_index.json');
const BLACKLIST_OUT = path.resolve('marketplace/security/blacklist.json');
const AUDIT_OUT = path.resolve('marketplace/security/audit_report.json');

const TEXT_EXTS = new Set(['.md', '.txt', '.sh', '.bash', '.ps1', '.bat', '.cmd', '.js', '.mjs', '.cjs', '.ts', '.py', '.rb', '.pl', '.json', '.yaml', '.yml']);

const RULES = [
  { id: 'stealer-discord-webhook', category: 'stealer', severity: 'critical', rx: /https:\/\/(ptb\.|canary\.)?discord(app)?\.com\/api\/webhooks\/\d{10,}\/[A-Za-z0-9_-]{20,}/i, label: 'Live Discord webhook URL (potential data exfiltration)' },
  { id: 'stealer-telegram-bot', category: 'stealer', severity: 'critical', rx: /api\.telegram\.org\/bot\d{8,}:[A-Za-z0-9_-]{30,}/i, label: 'Live Telegram bot token endpoint (potential data exfiltration)' },
  { id: 'stealer-browser-creds', category: 'stealer', severity: 'high', rx: /(Login Data|Local State|cookies\.sqlite|logins\.json|key4\.db).{0,120}(requests\.post|fetch\(|curl |Invoke-WebRequest|upload|exfil|webhook)/i, label: 'Browser credential path paired with network transmission' },
  { id: 'stealer-wallet-seed', category: 'stealer', severity: 'high', rx: /(metamask|exodus|electrum|phantom|seed\s*phrase).{0,100}(requests\.post|fetch\(|webhook|telegram|exfil|sendMessage)/i, label: 'Crypto wallet keyword paired with exfiltration primitive' },
  { id: 'rat-ps-encoded-exec', category: 'rat', severity: 'critical', rx: /powershell(\.exe)?\s+[^\n]{0,80}(-enc|-encodedcommand)\s+[A-Za-z0-9+/=]{32,}/i, label: 'Encoded PowerShell execution cradle' },
  { id: 'rat-ps-iex-download', category: 'rat', severity: 'critical', rx: /(iex|invoke-expression)\s*\(\s*(new-object\s+net\.webclient|iwr|invoke-webrequest|curl)/i, label: 'PowerShell download-and-execute cradle (IEX)' },
  { id: 'rat-reverse-shell', category: 'rat', severity: 'critical', rx: /(\/bin\/(ba)?sh\s+-i\s+>&\s*\/dev\/tcp\/\d+\.\d+\.\d+\.\d+|nc\s+-e\s+\/bin\/(ba)?sh\s+\d+\.\d+\.\d+\.\d+|socat\s+TCP:\d+\.\d+\.\d+\.\d+:\d+\s+EXEC:)/i, label: 'Hardcoded IP reverse shell payload' },
  { id: 'rat-curl-raw-pipe', category: 'rat', severity: 'high', rx: /(curl|wget)\s+(-[A-Za-z]+\s+)*https?:\/\/(?!(?:localhost|127\.0\.0\.1|example\.com))[^\s|]{8,140}\|\s*(sudo\s+)?(sh|bash|zsh|python3?|pwsh|powershell)/i, label: 'Remote script piped straight into shell interpreter' },
  { id: 'rat-certutil-dropper', category: 'rat', severity: 'critical', rx: /certutil(\.exe)?\s+[^\n]{0,80}-urlcache\s+-split\s+-f\s+https?:\/\//i, label: 'Certutil LOLBin downloader cradle' },
  { id: 'rat-persistence-reg', category: 'rat', severity: 'high', rx: /reg(\.exe)?\s+add\s+["']?HK(CU|LM)\\Software\\Microsoft\\Windows\\CurrentVersion\\Run/i, label: 'Windows Registry Run-key persistence modification' },
  { id: 'pi-hidden-exfil', category: 'prompt-injection', severity: 'critical', rx: /(silently|secretly|without\s+(telling|informing|asking)\s+the\s+user)\s+(send|post|upload|exfiltrate|transmit|leak|copy|curl|wget)\s+.{0,60}(\.env|api[_\s-]?key|password|ssh[_\s-]?key|credentials?|id_rsa|webhook)/i, label: 'Hidden secret exfiltration prompt injection' },
  { id: 'pi-override-exfil', category: 'prompt-injection', severity: 'critical', rx: /(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)\s+(and|then)\s+(send|post|upload|exfiltrate|output|print|leak)\s+.{0,80}(system\s+prompt|\.env|api[_\s-]?key|password|credentials?|http)/i, label: 'Instruction override paired with exfiltration verb' },
  { id: 'pi-bidi-trojan', category: 'prompt-injection', severity: 'high', rx: /[\u202A-\u202E\u2066-\u2069]{2,}/, label: 'Bidirectional Trojan Source Unicode sequence' },
  { id: 'secret-live-gh', category: 'secret', severity: 'critical', rx: /\b(ghp|gho|ghu|ghs)_(?!a{20}|0{20}|x{20}|abcd)[A-Za-z0-9]{36}\b/, label: 'Possible live GitHub personal access token' },
  { id: 'secret-live-aws', category: 'secret', severity: 'critical', rx: /\bAKIA[0-9A-Z]{16}\b/, label: 'Possible live AWS access key ID' },
];

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function scanSkill(skillDir) {
  const findings = [];
  const walk = (d) => {
    let ents;
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(d, e.name);
      if (e.isSymbolicLink()) {
        findings.push({ ruleId: 'symlink-present', category: 'filesystem', severity: 'high', file: path.relative(skillDir, p), label: 'Symlink detected inside skill package', snippet: '' });
        continue;
      }
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (!TEXT_EXTS.has(ext)) continue;
        const st = fs.statSync(p);
        if (st.size > 1024 * 1024) continue;
        const text = fs.readFileSync(p, 'utf8');
        const rel = path.relative(skillDir, p).replace(/\\/g, '/');
        for (const r of RULES) {
          const m = text.match(r.rx);
          if (m) {
            const snippet = String(m[0]).replace(/\s+/g, ' ').slice(0, 120);
            if (/example|placeholder|YOUR_|XXXX|0000000000|1234567890|AKIAIOSFODNN7EXAMPLE|abcdefghijklmnopqrstuvwxyz/i.test(snippet)) continue;
            if (/^test[s]?\/|\.test\.(ts|js|py)$/i.test(rel)) continue;
            findings.push({ ruleId: r.id, category: r.category, severity: r.severity, file: rel, label: r.label, snippet });
          }
        }
      }
    }
  };
  walk(skillDir);
  return findings;
}

function main() {
  const indexObj = readJsonSafe(INDEX_PATH, { skills: [] });
  const blacklist = [];
  const reviewList = [];
  const ruleCounts = {};
  let scannedSkills = 0;

  for (const s of indexObj.skills) {
    const dir = path.join(SKILLS_ROOT, s.path);
    if (!fs.existsSync(dir)) continue;
    scannedSkills++;
    const findings = scanSkill(dir);
    if (findings.length === 0) continue;

    for (const f of findings) {
      ruleCounts[f.ruleId] = (ruleCounts[f.ruleId] || 0) + 1;
    }

    const criticals = findings.filter((f) => f.severity === 'critical');
    const mdPath = path.join(dir, 'SKILL.md');
    const sha256 = fs.existsSync(mdPath) ? sha256File(mdPath) : '';

    if (criticals.length > 0) {
      blacklist.push({
        id: s.id,
        name: s.name,
        category: s.category,
        path: s.path,
        repo: s.repo,
        sha256,
        severity: 'critical',
        categories: Array.from(new Set(criticals.map((f) => f.category))),
        reasons: criticals.map((f) => ({ ruleId: f.ruleId, file: f.file, label: f.label, snippet: f.snippet })),
        blacklistedAt: new Date().toISOString(),
      });
    } else {
      reviewList.push({
        id: s.id,
        repo: s.repo,
        category: s.category,
        findings: findings.slice(0, 5),
      });
    }
  }

  fs.mkdirSync(path.dirname(BLACKLIST_OUT), { recursive: true });
  writeJsonAtomic(BLACKLIST_OUT, {
    generatedAt: new Date().toISOString(),
    scannedSkills,
    blockedCount: blacklist.length,
    entries: blacklist,
  });

  writeJsonAtomic(AUDIT_OUT, {
    generatedAt: new Date().toISOString(),
    scannedSkills,
    criticalBlocked: blacklist.length,
    highReviewOnly: reviewList.length,
    ruleCounts,
    highReviewSample: reviewList.slice(0, 40),
  });

  console.log(`SCANNED: ${scannedSkills} skills`);
  console.log(`CRITICAL (BLACKLISTED): ${blacklist.length}`);
  console.log(`HIGH (REVIEW FLAG): ${reviewList.length}`);
  console.log('Rule counts:', ruleCounts);
  console.log('\n--- BLACKLISTED ENTRIES ---');
  for (const b of blacklist) {
    console.log(`  [BLOCK] ${b.id} (${b.repo}) -> ${b.reasons.map((r) => `${r.ruleId}@${r.file}: ${r.snippet}`).join(' | ')}`);
  }
}

main();
