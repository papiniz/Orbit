import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openDatabase } from '../../database/db.mjs';

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '.venv', '__pycache__', 'target', 'bin', 'obj', 'coverage']);
const SENSITIVE_FILE_PATTERNS = [/^\.env/i, /\.pem$/i, /\.key$/i, /id_rsa/i, /credentials/i, /secrets?\./i, /\.pfx$/i, /\.keystore$/i];
const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.cs', '.cpp', '.c', '.h', '.rs', '.go', '.java', '.gd', '.json', '.md', '.toml', '.yaml', '.yml', '.sql', '.css', '.html']);

export function isSensitiveFilename(fileName) {
  return SENSITIVE_FILE_PATTERNS.some((rx) => rx.test(fileName));
}

export function scanProjectContext(rootPath, { maxFiles = 400 } = {}) {
  const resolved = path.resolve(rootPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Project path not found: ${resolved}`);
  }
  const files = [];
  const excludedSensitive = [];
  const stack = new Set();

  const walk = (dir) => {
    if (files.length >= maxFiles) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (files.length >= maxFiles) break;
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        walk(path.join(dir, entry.name));
      } else if (entry.isFile()) {
        const rel = path.relative(resolved, path.join(dir, entry.name)).replace(/\\/g, '/');
        if (isSensitiveFilename(entry.name)) {
          excludedSensitive.push(rel);
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase();
        if (entry.name === 'package.json') stack.add('Node.js');
        if (entry.name === 'pyproject.toml' || entry.name === 'requirements.txt') stack.add('Python');
        if (entry.name === 'Cargo.toml') stack.add('Rust');
        if (entry.name === 'go.mod') stack.add('Go');
        if (entry.name === 'project.godot') stack.add('Godot');
        if (entry.name.endsWith('.uproject')) stack.add('Unreal Engine');
        if (entry.name.endsWith('.csproj') || entry.name.endsWith('.sln')) stack.add('.NET / Unity');
        if (entry.name === 'CMakeLists.txt') stack.add('C/C++ CMake');
        if (!CODE_EXTENSIONS.has(ext)) continue;
        const stat = fs.statSync(path.join(dir, entry.name));
        files.push({ path: rel, size: stat.size, ext });
      }
    }
  };
  walk(resolved);

  const summary = `Scanned ${files.length} non-sensitive files (${excludedSensitive.length} sensitive files excluded). Stack: ${Array.from(stack).join(', ') || 'generic'}.`;
  try {
    const db = openDatabase();
    const id = crypto.createHash('sha1').update(resolved).digest('hex').slice(0, 16);
    db.prepare(`
      INSERT INTO projects (id, name, root_path, stack_json, indexed_files_count, summary, last_scanned_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(root_path) DO UPDATE SET
        stack_json = excluded.stack_json,
        indexed_files_count = excluded.indexed_files_count,
        summary = excluded.summary,
        last_scanned_at = excluded.last_scanned_at
    `).run(id, path.basename(resolved), resolved, JSON.stringify(Array.from(stack)), files.length, summary, new Date().toISOString());
  } catch { /* ignore if DB unavailable */ }

  return {
    rootPath: resolved,
    name: path.basename(resolved),
    stack: Array.from(stack),
    indexedFilesCount: files.length,
    excludedSensitiveCount: excludedSensitive.length,
    files,
    summary,
  };
}
