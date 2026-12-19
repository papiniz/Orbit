import fs from 'node:fs';
import path from 'node:path';
import { readJsonSafe } from '../config_manager.mjs';

const REQUIRED_FIELDS = ['id', 'name', 'version', 'description', 'category', 'license'];

export function validateSkillManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, errors: ['Manifest must be a JSON object'] };
  }
  for (const field of REQUIRED_FIELDS) {
    if (!manifest[field] || typeof manifest[field] !== 'string' || !manifest[field].trim()) {
      errors.push(`Missing or invalid required field: ${field}`);
    }
  }
  if (manifest.id && !/^[a-z0-9][a-z0-9._-]{0,80}$/i.test(manifest.id)) {
    errors.push(`Invalid skill id format: ${manifest.id}`);
  }
  if (manifest.version && !/^\d+\.\d+\.\d+/.test(manifest.version)) {
    errors.push(`Version should follow semver (e.g. 1.0.0): ${manifest.version}`);
  }
  for (const arrField of ['compatible_agents', 'required_dependencies', 'required_permissions', 'installation_targets', 'verification_tests', 'tags']) {
    if (manifest[arrField] !== undefined && !Array.isArray(manifest[arrField])) {
      errors.push(`Field "${arrField}" must be an array`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function loadSkillPackage(packageDir) {
  const resolved = path.resolve(packageDir);
  const manifestPath = path.join(resolved, 'manifest.json');
  const skillMdPath = path.join(resolved, 'SKILL.md');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing manifest.json in ${resolved}`);
  }
  if (!fs.existsSync(skillMdPath)) {
    throw new Error(`Missing SKILL.md in ${resolved}`);
  }
  const manifest = readJsonSafe(manifestPath);
  const validation = validateSkillManifest(manifest);
  if (!validation.ok) {
    throw new Error(`Invalid manifest in ${resolved}: ${validation.errors.join('; ')}`);
  }
  const skillMd = fs.readFileSync(skillMdPath, 'utf8');
  const files = listPackageFiles(resolved);
  return {
    manifest,
    skillMd,
    packagePath: resolved,
    files,
    tokenEstimate: estimateTokens(skillMd),
  };
}

export function listPackageFiles(dir, baseDir = dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listPackageFiles(full, baseDir));
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      files.push({
        path: path.relative(baseDir, full).replace(/\\/g, '/'),
        size: stat.size,
      });
    }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(String(text).length / 4);
}
