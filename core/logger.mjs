import fs from 'node:fs';
import path from 'node:path';
import { ensureOrbitDirs, getLogsDir } from './paths.mjs';
import { openDatabase } from '../database/db.mjs';

const SECRET_PATTERNS = [
  /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /((?:api[_-]?key|secret|token|password|credential)\s*[:=]\s*["']?)[^\s"',;]{8,}/gi,
];

export function redactSecrets(input) {
  if (input === null || input === undefined) return '';
  let text = typeof input === 'string' ? input : JSON.stringify(input);
  for (const pattern of SECRET_PATTERNS) {
    text = text.replace(pattern, (match, prefix) => {
      if (typeof prefix === 'string' && prefix.includes('=') || (typeof prefix === 'string' && prefix.includes(':'))) {
        return `${prefix}[REDACTED]`;
      }
      return '[REDACTED]';
    });
  }
  return text;
}

export function logAudit(level, component, event, message, metadata = {}) {
  const safeMessage = redactSecrets(message);
  const safeMeta = redactSecrets(metadata);
  const now = new Date().toISOString();

  try {
    const db = openDatabase();
    db.prepare(
      'INSERT INTO audit_logs (level, component, event, message, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(level, component, event, safeMessage, safeMeta, now);
  } catch {
    // Do not recurse or throw if logging during DB teardown
  }

  try {
    ensureOrbitDirs();
    const logFile = path.join(getLogsDir(), 'orbit.log');
    fs.appendFileSync(logFile, `${now} [${level.toUpperCase()}] ${component}:${event} ${safeMessage}\n`, 'utf8');
  } catch {
    // Ignore file logging failures in restricted environments
  }
}

export function getRecentLogs(limit = 100) {
  const db = openDatabase();
  return db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?').all(limit);
}
