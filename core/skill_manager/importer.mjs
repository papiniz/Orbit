import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { getCacheDir, getImportedSkillsDir, ensureOrbitDirs } from '../paths.mjs';
import { copyRecursive, sha256Directory } from '../backup_manager.mjs';
import { writeJsonAtomic } from '../config_manager.mjs';
import { scanDirectory } from '../security_engine/scanner.mjs';
import { parseSkillFrontmatter, assertSafeSkillName } from '../../adapters/agents/shared/helpers.mjs';
import { parseGitHubUrl } from '../repository_engine/evaluator.mjs';

export function discoverSkillsInLocalRepo(repoRoot) {
  const found = [];
  const skip = new Set(['.git', 'node_modules', 'dist', 'build', '.next']);

  const walk = (dir, depth = 0) => {
    if (depth > 5) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    const hasSkillMd = entries.some((e) => e.isFile() && e.name === 'SKILL.md');
    if (hasSkillMd) {
      const skillFile = path.join(dir, 'SKILL.md');
      const content = fs.readFileSync(skillFile, 'utf8');
      const fm = parseSkillFrontmatter(content);
      const id = (fm.name || path.basename(dir)).toLowerCase().replace(/[^a-z0-9._-]/g, '-');
      found.push({
        id,
        name: fm.name || path.basename(dir),
        description: fm.description || '',
        dir,
        relativePath: path.relative(repoRoot, dir).replace(/\\/g, '/'),
      });
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !skip.has(entry.name)) {
        walk(path.join(dir, entry.name), depth + 1);
      }
    }
  };
  walk(repoRoot);
  return found;
}

export function importSkillFromLocalDir({
  sourceDir,
  skillId = null,
  category = 'general',
  sourceRepository = '',
  sourceCommit = '',
  license = 'UNKNOWN',
  author = 'unknown',
}) {
  ensureOrbitDirs();
  const resolved = path.resolve(sourceDir);
  const skillMdPath = path.join(resolved, 'SKILL.md');
  if (!fs.existsSync(skillMdPath)) {
    throw new Error(`SKILL.md not found in ${resolved}`);
  }

  const security = scanDirectory(resolved, { entityType: 'skill-import', entityId: skillId || path.basename(resolved), persist: true });
  if (!security.passed) {
    throw new Error(`Security scan blocked import (${security.riskLevel}): ${security.findings.map((f) => f.message).join('; ')}`);
  }

  const content = fs.readFileSync(skillMdPath, 'utf8');
  const fm = parseSkillFrontmatter(content);
  const safeId = assertSafeSkillName((skillId || fm.name || path.basename(resolved)).toLowerCase().replace(/[^a-z0-9._-]/g, '-'));
  const destDir = path.join(getImportedSkillsDir(), safeId);

  if (fs.existsSync(destDir)) {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
  copyRecursive(resolved, destDir);

  const manifest = {
    id: safeId,
    name: fm.name || safeId,
    version: '1.0.0',
    description: fm.description || `Imported skill package from ${sourceRepository || resolved}`,
    category,
    skill_type: 'imported',
    source_repository: sourceRepository,
    source_commit: sourceCommit,
    license,
    author,
    tags: [category, 'imported'],
    compatible_agents: ['antigravity', 'opencode', 'kimi', 'claude', 'codex', 'gemini-cli', 'cursor', 'windsurf'],
    required_dependencies: [],
    required_permissions: ['read-workspace'],
    installation_targets: ['global', 'workspace'],
    verification_tests: ['skill-md-present', 'security-scan-passed'],
    imported_at: new Date().toISOString(),
  };

  if (!fs.existsSync(path.join(destDir, 'manifest.json'))) {
    writeJsonAtomic(path.join(destDir, 'manifest.json'), manifest);
  }

  return {
    manifest,
    packagePath: destDir,
    checksum: sha256Directory(destDir),
    security,
  };
}

export function importSkillFromGitHubRepo({ repoUrl, skillSubpath = null, skillId = null, category = 'general', license = 'UNKNOWN' }) {
  ensureOrbitDirs();
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed || parsed.isOrgOnly) {
    throw new Error(`Invalid GitHub repository URL: ${repoUrl}`);
  }
  const cloneDir = path.join(getCacheDir(), 'clones', `${parsed.owner}__${parsed.name}`);
  fs.mkdirSync(path.dirname(cloneDir), { recursive: true });
  if (fs.existsSync(cloneDir)) {
    fs.rmSync(cloneDir, { recursive: true, force: true });
  }

  const cloneRes = spawnSync('git', ['clone', '--depth', '1', `${parsed.url}.git`, cloneDir], {
    encoding: 'utf8',
    timeout: 60000,
    windowsHide: true,
  });
  if (cloneRes.status !== 0) {
    throw new Error(`git clone failed for ${parsed.url}: ${cloneRes.stderr || cloneRes.stdout}`);
  }

  const revRes = spawnSync('git', ['-C', cloneDir, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
  const commit = revRes.status === 0 ? revRes.stdout.trim() : '';

  const discovered = discoverSkillsInLocalRepo(cloneDir);
  let targetSkill = null;
  if (skillSubpath) {
    const candidate = path.resolve(cloneDir, skillSubpath);
    if (!candidate.startsWith(cloneDir)) {
      throw new Error('Unsafe skillSubpath rejected');
    }
    targetSkill = { dir: candidate };
  } else if (skillId) {
    targetSkill = discovered.find((s) => s.id === skillId || s.name === skillId);
  } else if (discovered.length === 1) {
    targetSkill = discovered[0];
  } else {
    return { ok: false, needsSelection: true, commit, discovered };
  }

  if (!targetSkill || !fs.existsSync(path.join(targetSkill.dir, 'SKILL.md'))) {
    throw new Error(`Requested skill not found in ${parsed.url}`);
  }

  const repoLicenseFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map((f) => path.join(cloneDir, f)).find((p) => fs.existsSync(p));
  const imported = importSkillFromLocalDir({
    sourceDir: targetSkill.dir,
    skillId: skillId || targetSkill.id,
    category,
    sourceRepository: parsed.url,
    sourceCommit: commit,
    license,
    author: parsed.owner,
  });

  if (repoLicenseFile && !fs.existsSync(path.join(imported.packagePath, 'LICENSE'))) {
    fs.copyFileSync(repoLicenseFile, path.join(imported.packagePath, 'LICENSE'));
  }

  return { ok: true, commit, ...imported };
}
