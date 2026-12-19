import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ORBIT_ROOT = path.resolve(__dirname, '..');

export function getHomeDir() {
  return process.env.ORBIT_TEST_HOME || os.homedir();
}

export function getOrbitDataDir() {
  if (process.env.ORBIT_DATA_DIR) {
    return path.resolve(process.env.ORBIT_DATA_DIR);
  }
  const home = getHomeDir();
  if (process.platform === 'win32') {
    const base = process.env.ORBIT_TEST_HOME
      ? path.join(home, 'AppData', 'Local')
      : (process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'));
    return path.join(base, 'ORBIT');
  }
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'ORBIT');
  }
  const xdg = process.env.ORBIT_TEST_HOME
    ? path.join(home, '.local', 'share')
    : (process.env.XDG_DATA_HOME || path.join(home, '.local', 'share'));
  return path.join(xdg, 'orbit');
}

export function getDatabasePath() {
  return path.join(getOrbitDataDir(), 'orbit.db');
}

export function getBackupsDir() {
  return path.join(getOrbitDataDir(), 'backups');
}

export function getCacheDir() {
  return path.join(getOrbitDataDir(), 'cache');
}

export function getLogsDir() {
  return path.join(getOrbitDataDir(), 'logs');
}

export function getInstalledPluginsDir() {
  return path.join(getOrbitDataDir(), 'plugins');
}

export function getImportedSkillsDir() {
  return path.join(getOrbitDataDir(), 'skills');
}

export function ensureOrbitDirs() {
  const dirs = [
    getOrbitDataDir(),
    getBackupsDir(),
    getCacheDir(),
    getLogsDir(),
    getInstalledPluginsDir(),
    getImportedSkillsDir(),
  ];
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function isPathInside(parentPath, candidatePath) {
  const resolvedParent = path.resolve(parentPath);
  const resolvedCandidate = path.resolve(candidatePath);
  const rel = path.relative(resolvedParent, resolvedCandidate);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function assertSafeRelativePath(relPath) {
  if (!relPath || typeof relPath !== 'string') {
    throw new Error('Invalid relative path');
  }
  if (path.isAbsolute(relPath) || relPath.includes('\0')) {
    throw new Error(`Unsafe path rejected: ${relPath}`);
  }
  const normalized = path.normalize(relPath);
  if (normalized.startsWith('..') || normalized.split(/[\\/]/).includes('..')) {
    throw new Error(`Path traversal rejected: ${relPath}`);
  }
  return normalized;
}
