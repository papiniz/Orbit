import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { ensureOrbitDirs, getDatabasePath } from '../core/paths.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

let activeDb = null;
let activeDbPath = null;

export function openDatabase(customPath = null) {
  const targetPath = customPath ? path.resolve(customPath) : getDatabasePath();
  if (activeDb && activeDbPath === targetPath) {
    return activeDb;
  }
  if (activeDb) {
    try { activeDb.close(); } catch { /* ignore */ }
    activeDb = null;
    activeDbPath = null;
  }
  if (!customPath) {
    ensureOrbitDirs();
  } else {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  runMigrations(db);
  activeDb = db;
  activeDbPath = targetPath;
  return db;
}

export function closeDatabase() {
  if (activeDb) {
    activeDb.close();
    activeDb = null;
    activeDbPath = null;
  }
}

export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
  const applied = new Set(
    db.prepare('SELECT version FROM schema_migrations').all().map((row) => row.version)
  );
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter((file) => /^\d+_.*\.sql$/.test(file))
    .sort();

  for (const file of files) {
    const version = Number.parseInt(file.split('_')[0], 10);
    if (applied.has(version)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
        version,
        file,
        new Date().toISOString()
      );
      db.exec('COMMIT;');
    } catch (error) {
      db.exec('ROLLBACK;');
      throw new Error(`Migration ${file} failed: ${error.message}`);
    }
  }
}

export function getSchemaVersion(db = openDatabase()) {
  const row = db.prepare('SELECT MAX(version) AS version FROM schema_migrations').get();
  return row?.version ?? 0;
}
