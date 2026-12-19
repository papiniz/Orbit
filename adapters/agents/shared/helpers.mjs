import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function findExecutable(names) {
  const list = Array.isArray(names) ? names : [names];
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  for (const name of list) {
    const res = spawnSync(finder, [name], { encoding: 'utf8', timeout: 3000, windowsHide: true });
    if (res.status === 0 && res.stdout) {
      const hit = res.stdout.split(/\r?\n/).map((l) => l.trim()).find(Boolean);
      if (hit && fs.existsSync(hit)) return hit;
    }
  }
  return null;
}

export function runVersionCommand(execPath, args = ['--version']) {
  if (!execPath) return null;
  const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(execPath);
  const res = spawnSync(execPath, args, { encoding: 'utf8', timeout: 4000, shell: useShell, windowsHide: true });
  const text = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
  if (!text) return null;
  return text.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || null;
}

export function parseSkillFrontmatter(markdown) {
  if (!markdown || typeof markdown !== 'string') return {};
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const out = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) out[key] = val;
  }
  return out;
}

export function listInstalledSkillsInDir(skillsDir) {
  if (!skillsDir || !fs.existsSync(skillsDir)) return [];
  const results = [];
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(skillsDir, entry.name);
    if (entry.isDirectory()) {
      const skillFile = path.join(full, 'SKILL.md');
      if (fs.existsSync(skillFile)) {
        const content = fs.readFileSync(skillFile, 'utf8');
        const meta = parseSkillFrontmatter(content);
        results.push({
          id: meta.name || entry.name,
          dirName: entry.name,
          name: meta.name || entry.name,
          description: meta.description || '',
          path: full,
          hasSkillMd: true,
        });
      }
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const content = fs.readFileSync(full, 'utf8');
      const meta = parseSkillFrontmatter(content);
      const base = entry.name.replace(/\.md$/i, '');
      results.push({
        id: meta.name || base,
        dirName: entry.name,
        name: meta.name || base,
        description: meta.description || '',
        path: full,
        hasSkillMd: false,
      });
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

export function assertSafeSkillName(skillId) {
  if (!skillId || typeof skillId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/.test(skillId)) {
    throw new Error(`Invalid skill identifier: ${skillId}`);
  }
  if (skillId.includes('..')) {
    throw new Error(`Path traversal rejected in skill id: ${skillId}`);
  }
  return skillId;
}

export function readFileIfExists(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf8');
}
