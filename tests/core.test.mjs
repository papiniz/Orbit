import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-core-test-'));
process.env.ORBIT_TEST_HOME = tmpRoot;
process.env.ORBIT_DATA_DIR = path.join(tmpRoot, 'orbit-data');

const { openDatabase, closeDatabase, getSchemaVersion } = await import('../database/db.mjs');
const { createBackup, restoreBackup } = await import('../core/backup_manager.mjs');
const { setSetting, getSetting, writeJsonAtomic, readJsonSafe } = await import('../core/config_manager.mjs');
const { redactSecrets, logAudit, getRecentLogs } = await import('../core/logger.mjs');

test.after(() => {
  closeDatabase();
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

test('SQLite migrations initialize cleanly and are idempotent', () => {
  const db = openDatabase();
  assert.equal(getSchemaVersion(db), 1);
  // Re-opening should not throw
  const db2 = openDatabase();
  assert.equal(getSchemaVersion(db2), 1);
});

test('atomic JSON write and read preserve integrity', () => {
  const filePath = path.join(tmpRoot, 'cfg.json');
  writeJsonAtomic(filePath, { hello: 'orbit', nested: { count: 3 } });
  const parsed = readJsonSafe(filePath);
  assert.deepEqual(parsed, { hello: 'orbit', nested: { count: 3 } });
});

test('backup and rollback restore previous file contents', () => {
  const targetFile = path.join(tmpRoot, 'user-config.json');
  fs.writeFileSync(targetFile, '{"original":true}\n', 'utf8');
  const bkp = createBackup({ entityType: 'config', entityId: 'test', agentId: 'antigravity', targetPath: targetFile });
  fs.writeFileSync(targetFile, '{"mutated":true}\n', 'utf8');
  restoreBackup(bkp.id);
  assert.equal(fs.readFileSync(targetFile, 'utf8'), '{"original":true}\n');
});

test('backup and rollback delete newly created targets that did not exist before', () => {
  const newDir = path.join(tmpRoot, 'brand-new-skill');
  const bkp = createBackup({ entityType: 'skill', entityId: 'new-skill', agentId: 'antigravity', targetPath: newDir });
  fs.mkdirSync(newDir, { recursive: true });
  fs.writeFileSync(path.join(newDir, 'SKILL.md'), '# test\n', 'utf8');
  restoreBackup(bkp.id);
  assert.equal(fs.existsSync(newDir), false);
});

test('settings persist in SQLite', () => {
  setSetting('defaultWorkspace', 'C:\\Demo\\Project');
  assert.equal(getSetting('defaultWorkspace'), 'C:\\Demo\\Project');
});

test('logger redacts API keys and tokens', () => {
  const raw = 'token=ghp_1234567890abcdefghijklmnop sk-1234567890abcdefghijklmnop';
  const redacted = redactSecrets(raw);
  assert.equal(redacted.includes('ghp_123456'), false);
  assert.equal(redacted.includes('sk-123456'), false);
  logAudit('info', 'test', 'redact', raw);
  const logs = getRecentLogs(5);
  assert.equal(logs[0].message.includes('ghp_123456'), false);
});
