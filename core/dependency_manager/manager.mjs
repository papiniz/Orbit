import { spawnSync } from 'node:child_process';
import { openDatabase } from '../../database/db.mjs';

const DEPENDENCY_SPECS = [
  { id: 'node', name: 'Node.js', commands: ['node'], args: ['-v'], installSource: 'https://nodejs.org (winget install OpenJS.NodeJS.LTS)', requiredBy: ['orbit-core', 'mcp-npx'] },
  { id: 'npm', name: 'npm', commands: ['npm'], args: ['-v'], installSource: 'Bundled with Node.js', requiredBy: ['mcp-npx'] },
  { id: 'pnpm', name: 'pnpm', commands: ['pnpm'], args: ['-v'], installSource: 'npm install -g pnpm', requiredBy: ['frontend-skills'] },
  { id: 'bun', name: 'Bun', commands: ['bun'], args: ['-v'], installSource: 'https://bun.sh', requiredBy: ['fast-ts-tools'] },
  { id: 'python', name: 'Python', commands: ['python', 'python3', 'py'], args: ['--version'], installSource: 'https://python.org (winget install Python.Python.3.12)', requiredBy: ['python-mcp', 'blender-skills', 'data-skills'] },
  { id: 'uv', name: 'uv (Python)', commands: ['uv'], args: ['--version'], installSource: 'https://docs.astral.sh/uv (winget install astral-sh.uv)', requiredBy: ['python-mcp-uvx'] },
  { id: 'git', name: 'Git', commands: ['git'], args: ['--version'], installSource: 'https://git-scm.com (winget install Git.Git)', requiredBy: ['skill-importer', 'git-mcp'] },
  { id: 'cmake', name: 'CMake', commands: ['cmake'], args: ['--version'], installSource: 'https://cmake.org', requiredBy: ['cpp-engineering'] },
  { id: 'dotnet', name: '.NET SDK', commands: ['dotnet'], args: ['--version'], installSource: 'https://dotnet.microsoft.com', requiredBy: ['unity-dev', 'csharp-dev'] },
  { id: 'rust', name: 'Rust / Cargo', commands: ['cargo'], args: ['--version'], installSource: 'https://rustup.rs', requiredBy: ['rust-dev'] },
  { id: 'go', name: 'Go', commands: ['go'], args: ['version'], installSource: 'https://go.dev', requiredBy: ['go-dev'] },
  { id: 'java', name: 'Java', commands: ['java'], args: ['-version'], installSource: 'https://adoptium.net', requiredBy: ['android-dev', 'jvm-tools'] },
  { id: 'docker', name: 'Docker', commands: ['docker'], args: ['--version'], installSource: 'https://docker.com', requiredBy: ['container-mcp', 'searxng'] },
];

function resolveCommandPath(cmd) {
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  const res = spawnSync(finder, [cmd], { encoding: 'utf8', timeout: 4000, windowsHide: true });
  if (res.status === 0 && res.stdout) {
    const first = res.stdout.split(/\r?\n/).map((l) => l.trim()).find(Boolean);
    if (first) return first;
  }
  return null;
}

function probeVersion(cmd, args) {
  const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmd);
  const res = spawnSync(cmd, args, { encoding: 'utf8', timeout: 5000, shell: useShell, windowsHide: true });
  const output = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
  if (res.status !== 0 && !output) return null;
  const firstLine = output.split(/\r?\n/).map((l) => l.trim()).find(Boolean);
  return firstLine || null;
}

export function detectDependencies({ persist = true } = {}) {
  const now = new Date().toISOString();
  const results = [];

  for (const spec of DEPENDENCY_SPECS) {
    let foundPath = null;
    let version = null;
    for (const cmd of spec.commands) {
      const resolved = resolveCommandPath(cmd);
      if (resolved) {
        foundPath = resolved;
        version = probeVersion(resolved, spec.args);
        break;
      }
    }
    const item = {
      id: spec.id,
      name: spec.name,
      detected: Boolean(foundPath),
      version,
      executablePath: foundPath,
      requiredBy: spec.requiredBy,
      installSource: spec.installSource,
      checkedAt: now,
    };
    results.push(item);

    if (persist) {
      const db = openDatabase();
      db.prepare(`
        INSERT INTO dependencies (id, name, detected, version, executable_path, required_by_json, install_source, checked_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          detected = excluded.detected,
          version = excluded.version,
          executable_path = excluded.executable_path,
          checked_at = excluded.checked_at
      `).run(item.id, item.name, item.detected ? 1 : 0, item.version, item.executablePath, JSON.stringify(item.requiredBy), item.installSource, item.checkedAt);
    }
  }

  return results;
}

export function getDependencyPlan(requiredIds = []) {
  const all = detectDependencies({ persist: true });
  const map = new Map(all.map((d) => [d.id, d]));
  const missing = [];
  const present = [];

  for (const id of requiredIds) {
    const dep = map.get(id.toLowerCase());
    if (!dep) {
      missing.push({
        id,
        name: id,
        detected: false,
        reason: 'Required by selected package',
        installSource: 'Manual verification required',
        requiresUserConsent: true,
      });
    } else if (!dep.detected) {
      missing.push({
        ...dep,
        reason: `Required by: ${dep.requiredBy.join(', ')}`,
        requiresUserConsent: true,
      });
    } else {
      present.push(dep);
    }
  }

  return { present, missing, autoInstallPerformed: false };
}

export function listCachedDependencies() {
  const db = openDatabase();
  const rows = db.prepare('SELECT * FROM dependencies ORDER BY detected DESC, name ASC').all();
  if (rows.length === 0) {
    return detectDependencies({ persist: true });
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    detected: Boolean(row.detected),
    version: row.version,
    executablePath: row.executable_path,
    requiredBy: JSON.parse(row.required_by_json || '[]'),
    installSource: row.install_source,
    checkedAt: row.checked_at,
  }));
}
