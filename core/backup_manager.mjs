import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ensureOrbitDirs, getBackupsDir } from './paths.mjs';
import { openDatabase } from '../database/db.mjs';

export function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

export function sha256Directory(dirPath) {
  const hash = crypto.createHash('sha256');
  const walk = (current) => {
    const entries = fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      const rel = path.relative(dirPath, full).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        hash.update(`D:${rel}\n`);
        walk(full);
      } else if (entry.isFile()) {
        hash.update(`F:${rel}:${sha256File(full)}\n`);
      }
    }
  };
  walk(dirPath);
  return hash.digest('hex');
}

export function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

export function createBackup({ entityType, entityId = null, agentId = null, targetPath }) {
  ensureOrbitDirs();
  const id = `bkp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const backupRoot = path.join(getBackupsDir(), id);
  const resolvedTarget = path.resolve(targetPath);
  const exists = fs.existsSync(resolvedTarget);
  let sha256 = null;
  let storedPath = backupRoot;

  if (exists) {
    const stat = fs.lstatSync(resolvedTarget);
    if (stat.isDirectory()) {
      copyRecursive(resolvedTarget, backupRoot);
      sha256 = sha256Directory(backupRoot);
    } else if (stat.isFile()) {
      fs.mkdirSync(backupRoot, { recursive: true });
      storedPath = path.join(backupRoot, path.basename(resolvedTarget));
      fs.copyFileSync(resolvedTarget, storedPath);
      sha256 = sha256File(storedPath);
    }
  } else {
    fs.mkdirSync(backupRoot, { recursive: true });
  }

  const db = openDatabase();
  db.prepare(`
    INSERT INTO backups (id, entity_type, entity_id, agent_id, original_path, backup_path, existed, sha256, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, entityType, entityId, agentId, resolvedTarget, storedPath, exists ? 1 : 0, sha256, new Date().toISOString());

  return { id, originalPath: resolvedTarget, backupPath: storedPath, existed: exists, sha256 };
}

export function restoreBackup(backupId) {
  const db = openDatabase();
  const record = db.prepare('SELECT * FROM backups WHERE id = ?').get(backupId);
  if (!record) {
    throw new Error(`Backup not found: ${backupId}`);
  }
  const originalPath = record.original_path;
  if (!record.existed) {
    if (fs.existsSync(originalPath)) {
      fs.rmSync(originalPath, { recursive: true, force: true });
    }
  } else {
    if (!fs.existsSync(record.backup_path)) {
      throw new Error(`Backup payload missing on disk: ${record.backup_path}`);
    }
    const stat = fs.lstatSync(record.backup_path);
    if (stat.isDirectory()) {
      const currentHash = sha256Directory(record.backup_path);
      if (record.sha256 && currentHash !== record.sha256) {
        throw new Error(`Backup integrity check failed for ${backupId}`);
      }
      fs.rmSync(originalPath, { recursive: true, force: true });
      copyRecursive(record.backup_path, originalPath);
    } else {
      const currentHash = sha256File(record.backup_path);
      if (record.sha256 && currentHash !== record.sha256) {
        throw new Error(`Backup integrity check failed for ${backupId}`);
      }
      fs.mkdirSync(path.dirname(originalPath), { recursive: true });
      fs.copyFileSync(record.backup_path, originalPath);
    }
  }
  db.prepare('UPDATE backups SET restored_at = ? WHERE id = ?').run(new Date().toISOString(), backupId);
  return { id: backupId, restoredTo: originalPath, existedBefore: Boolean(record.existed) };
}

export function listBackups(limit = 50) {
  const db = openDatabase();
  return db.prepare('SELECT * FROM backups ORDER BY created_at DESC LIMIT ?').all(limit);
}
