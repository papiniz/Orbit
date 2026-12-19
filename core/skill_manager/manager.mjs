import fs from 'node:fs';
import path from 'node:path';
import { openDatabase } from '../../database/db.mjs';
import { ORBIT_ROOT, getImportedSkillsDir } from '../paths.mjs';
import { loadSkillPackage } from './manifest.mjs';
import { scanDirectory } from '../security_engine/scanner.mjs';
import { sha256Directory, restoreBackup } from '../backup_manager.mjs';
import { getAgentAdapter } from '../../adapters/agents/registry.mjs';
import { readJsonSafe } from '../config_manager.mjs';
import { logAudit } from '../logger.mjs';

const MARKETPLACE_SKILLS_DIR = path.join(ORBIT_ROOT, 'marketplace', 'skills');
const COLLECTIONS_FILE = path.join(ORBIT_ROOT, 'marketplace', 'collections', 'catalog.json');

function collectSkillPackageDirs(baseDir) {
  const found = [];
  if (!fs.existsSync(baseDir)) return found;
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
    const pkgDir = path.join(baseDir, entry.name);
    if (fs.existsSync(path.join(pkgDir, 'manifest.json')) && fs.existsSync(path.join(pkgDir, 'SKILL.md'))) {
      found.push(pkgDir);
      continue;
    }
    for (const sub of fs.readdirSync(pkgDir, { withFileTypes: true })) {
      if (!sub.isDirectory() || sub.name.startsWith('_')) continue;
      const nestedDir = path.join(pkgDir, sub.name);
      if (fs.existsSync(path.join(nestedDir, 'manifest.json')) && fs.existsSync(path.join(nestedDir, 'SKILL.md'))) {
        found.push(nestedDir);
      }
    }
  }
  return found;
}

export function indexSkillCatalog() {
  const db = openDatabase();
  const sources = [MARKETPLACE_SKILLS_DIR, getImportedSkillsDir()];
  const indexed = [];
  const seenIds = new Set();

  for (const baseDir of sources) {
    for (const pkgDir of collectSkillPackageDirs(baseDir)) {
      try {
        const pkg = loadSkillPackage(pkgDir);
        const m = pkg.manifest;
        if (seenIds.has(m.id)) continue;
        seenIds.add(m.id);
        const checksum = m.content_sha256 || sha256Directory(pkgDir);
        const now = new Date().toISOString();
        const riskLevel = m.security_risk || scanDirectory(pkgDir, { entityType: 'skill', entityId: m.id, persist: false }).riskLevel;
        const findingsJson = m.security_risk ? '[]' : JSON.stringify(scanDirectory(pkgDir, { entityType: 'skill', entityId: m.id, persist: false }).findings);

        db.prepare(`
          INSERT INTO skills (
            id, name, version, description, category, subcategory, skill_type,
            source_repository, source_commit, license, author, tags_json,
            compatible_agents_json, required_dependencies_json, required_permissions_json,
            installation_targets_json, package_path, security_status, security_findings_json,
            quality_score, evaluation_status, token_estimate, checksum, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            version = excluded.version,
            description = excluded.description,
            category = excluded.category,
            subcategory = excluded.subcategory,
            skill_type = excluded.skill_type,
            source_repository = excluded.source_repository,
            source_commit = excluded.source_commit,
            license = excluded.license,
            author = excluded.author,
            tags_json = excluded.tags_json,
            compatible_agents_json = excluded.compatible_agents_json,
            required_dependencies_json = excluded.required_dependencies_json,
            required_permissions_json = excluded.required_permissions_json,
            installation_targets_json = excluded.installation_targets_json,
            package_path = excluded.package_path,
            security_status = excluded.security_status,
            security_findings_json = excluded.security_findings_json,
            token_estimate = excluded.token_estimate,
            checksum = excluded.checksum,
            updated_at = excluded.updated_at
        `).run(
          m.id,
          m.name,
          m.version,
          m.description,
          m.category,
          m.subcategory || null,
          m.skill_type || 'orbit-authored',
          m.source_repository || 'ORBIT local catalog',
          m.source_commit || null,
          m.license,
          m.author || 'ORBIT',
          JSON.stringify(m.tags || []),
          JSON.stringify(m.compatible_agents || []),
          JSON.stringify(m.required_dependencies || []),
          JSON.stringify(m.required_permissions || []),
          JSON.stringify(m.installation_targets || ['global', 'workspace']),
          pkgDir,
          riskLevel,
          findingsJson,
          m.quality_score ?? null,
          m.evaluation_status || 'reviewed',
          pkg.tokenEstimate,
          checksum,
          now
        );
        indexed.push(m.id);
      } catch (err) {
        logAudit('warn', 'skill-manager', 'index-skip', `Skipped ${pkgDir}: ${err.message}`);
      }
    }
  }

  // Remove catalog entries whose skill packages were deleted from disk
  const existingRows = db.prepare('SELECT id FROM skills').all();
  for (const row of existingRows) {
    if (!seenIds.has(row.id)) {
      db.prepare('DELETE FROM skills WHERE id = ?').run(row.id);
    }
  }

  indexCollections();
  return indexed;
}

export function indexCollections() {
  if (!fs.existsSync(COLLECTIONS_FILE)) return [];
  const list = readJsonSafe(COLLECTIONS_FILE, []) || [];
  const db = openDatabase();
  for (const c of list) {
    db.prepare(`
      INSERT INTO collections (id, name, description, category, skill_ids_json, recommended_mcp_ids_json, target_roles_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        category = excluded.category,
        skill_ids_json = excluded.skill_ids_json,
        recommended_mcp_ids_json = excluded.recommended_mcp_ids_json,
        target_roles_json = excluded.target_roles_json
    `).run(c.id, c.name, c.description, c.category, JSON.stringify(c.skillIds || []), JSON.stringify(c.recommendedMcpIds || []), JSON.stringify(c.targetRoles || []));
  }
  const keepIds = new Set(list.map((c) => c.id));
  for (const row of db.prepare('SELECT id FROM collections').all()) {
    if (!keepIds.has(row.id)) db.prepare('DELETE FROM collections WHERE id = ?').run(row.id);
  }
  return list;
}

function hydrateSkill(row) {
  return {
    id: row.id,
    name: row.name,
    version: row.version,
    description: row.description,
    category: row.category,
    subcategory: row.subcategory,
    skillType: row.skill_type,
    sourceRepository: row.source_repository,
    sourceCommit: row.source_commit,
    license: row.license,
    author: row.author,
    tags: JSON.parse(row.tags_json || '[]'),
    compatibleAgents: JSON.parse(row.compatible_agents_json || '[]'),
    requiredDependencies: JSON.parse(row.required_dependencies_json || '[]'),
    requiredPermissions: JSON.parse(row.required_permissions_json || '[]'),
    installationTargets: JSON.parse(row.installation_targets_json || '[]'),
    packagePath: row.package_path,
    securityStatus: row.security_status,
    securityFindings: JSON.parse(row.security_findings_json || '[]'),
    qualityScore: row.quality_score,
    evaluationStatus: row.evaluation_status,
    tokenEstimate: row.token_estimate,
    checksum: row.checksum,
    updatedAt: row.updated_at,
  };
}

export function listSkills({ category = null, subcategory = null, agentId = null, search = null, license = null, repo = null, risk = null, verifiedOnly = false } = {}) {
  const db = openDatabase();
  let rows = db.prepare('SELECT * FROM skills ORDER BY category ASC, name ASC').all().map(hydrateSkill);
  const installedRows = db.prepare("SELECT * FROM installed_skills WHERE status = 'installed'").all();
  const bySkill = new Map();
  for (const inst of installedRows) {
    if (!bySkill.has(inst.skill_id)) bySkill.set(inst.skill_id, []);
    bySkill.get(inst.skill_id).push(inst);
  }

  rows = rows.map((s) => ({
    ...s,
    installations: bySkill.get(s.id) || [],
    installed: (bySkill.get(s.id) || []).length > 0,
  }));

  if (category) rows = rows.filter((s) => s.category === category);
  if (subcategory) rows = rows.filter((s) => s.subcategory === subcategory);
  if (agentId) rows = rows.filter((s) => s.compatibleAgents.includes(agentId));
  if (license) rows = rows.filter((s) => s.license.toLowerCase().includes(license.toLowerCase()));
  if (repo) rows = rows.filter((s) => String(s.sourceRepository || '').toLowerCase().includes(repo.toLowerCase()));
  if (risk) rows = rows.filter((s) => s.securityStatus === risk);
  if (verifiedOnly) rows = rows.filter((s) => s.evaluationStatus === 'verified' || s.evaluationStatus === 'reviewed');
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((s) =>
      s.id.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      (s.subcategory || '').toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  return rows;
}

export function getSkillFacets() {
  const db = openDatabase();
  const rows = db.prepare('SELECT category, source_repository, security_status FROM skills').all();
  const categories = {};
  const repos = {};
  const risks = {};
  for (const r of rows) {
    categories[r.category] = (categories[r.category] || 0) + 1;
    const slug = String(r.source_repository || '').replace('https://github.com/', '');
    if (slug) repos[slug] = (repos[slug] || 0) + 1;
    risks[r.security_status] = (risks[r.security_status] || 0) + 1;
  }
  return {
    total: rows.length,
    categories: Object.entries(categories).sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, count })),
    repositories: Object.entries(repos).sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, count })),
    risks: Object.entries(risks).map(([id, count]) => ({ id, count })),
  };
}

export function inspectSkill(skillId) {
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
  if (!row) throw new Error(`Skill not found: ${skillId}`);
  const skill = hydrateSkill(row);
  const pkg = loadSkillPackage(skill.packagePath);
  const installations = db.prepare('SELECT * FROM installed_skills WHERE skill_id = ?').all(skillId);
  return {
    ...skill,
    skillMd: pkg.skillMd,
    files: pkg.files,
    manifest: pkg.manifest,
    installations,
  };
}

export function loadBlacklist() {
  const blPath = path.join(ORBIT_ROOT, 'marketplace', 'security', 'blacklist.json');
  if (!fs.existsSync(blPath)) return new Set();
  const data = readJsonSafe(blPath, { entries: [] });
  return new Set((data?.entries || []).map((e) => e.id));
}

export function installSkillToAgent({ skillId, agentId, scope = 'global', workspacePath = null, allowWarnings = false }) {
  const blacklist = loadBlacklist();
  if (blacklist.has(skillId)) {
    recordHistory('install', 'skill', skillId, agentId, scope, null, null, 'blocked', { reason: 'blacklisted' }, 'Skill is blacklisted by ORBIT security audit');
    throw new Error(`Skill "${skillId}" is blacklisted and blocked from installation.`);
  }
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
  if (!row) throw new Error(`Skill not found in catalog: ${skillId}`);
  const adapter = getAgentAdapter(agentId);
  if (!adapter) throw new Error(`Unknown agent adapter: ${agentId}`);

  const scan = scanDirectory(row.package_path, { entityType: 'skill', entityId: skillId, persist: true });
  if (!scan.passed) {
    recordHistory('install', 'skill', skillId, agentId, scope, null, null, 'blocked', { riskLevel: scan.riskLevel }, 'Blocked by security scan');
    throw new Error(`Security scan blocked installation of "${skillId}" (${scan.riskLevel}).`);
  }
  if (scan.riskLevel === 'medium' && !allowWarnings) {
    // Allow install while logging medium findings explicitly
    logAudit('warn', 'skill-manager', 'install-warning', `Installing ${skillId} with medium security findings`);
  }

  const now = new Date().toISOString();
  try {
    const result = adapter.installSkill({
      skillId,
      sourceDir: row.package_path,
      scope,
      workspacePath,
    });
    const wsKey = scope === 'workspace' ? (workspacePath ? path.resolve(workspacePath) : '') : '';
    db.prepare(`
      INSERT INTO installed_skills (
        skill_id, skill_version, agent_id, scope, workspace_path,
        target_path, backup_id, checksum, status, installed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'installed', ?, ?)
      ON CONFLICT(skill_id, agent_id, scope, workspace_path) DO UPDATE SET
        skill_version = excluded.skill_version,
        target_path = excluded.target_path,
        backup_id = excluded.backup_id,
        checksum = excluded.checksum,
        status = 'installed',
        updated_at = excluded.updated_at
    `).run(skillId, row.version, agentId, scope, wsKey, result.targetPath, result.backupId, result.checksum, now, now);

    recordHistory('install', 'skill', skillId, agentId, scope, result.targetPath, result.backupId, 'success', { version: row.version, checksum: result.checksum, securityRisk: scan.riskLevel });
    logAudit('info', 'skill-manager', 'install', `Installed ${skillId} to ${agentId} (${scope})`);
    return { ...result, security: scan };
  } catch (error) {
    recordHistory('install', 'skill', skillId, agentId, scope, null, null, 'failed', {}, error.message);
    logAudit('error', 'skill-manager', 'install-failed', `Failed installing ${skillId} to ${agentId}: ${error.message}`);
    throw error;
  }
}

export function installSkillMultiAgent({ skillId, agentIds, scope = 'global', workspacePath = null }) {
  const results = [];
  for (const agentId of agentIds) {
    try {
      results.push(installSkillToAgent({ skillId, agentId, scope, workspacePath }));
    } catch (error) {
      results.push({ ok: false, agentId, skillId, scope, error: error.message });
    }
  }
  return results;
}

export function removeSkillFromAgent({ skillId, agentId, scope = 'global', workspacePath = null }) {
  const db = openDatabase();
  const adapter = getAgentAdapter(agentId);
  if (!adapter) throw new Error(`Unknown agent adapter: ${agentId}`);
  const result = adapter.removeSkill({ skillId, scope, workspacePath });
  const wsKey = scope === 'workspace' ? (workspacePath ? path.resolve(workspacePath) : '') : '';
  db.prepare(`
    UPDATE installed_skills SET status = 'removed', backup_id = ?, updated_at = ?
    WHERE skill_id = ? AND agent_id = ? AND scope = ? AND workspace_path = ?
  `).run(result.backupId, new Date().toISOString(), skillId, agentId, scope, wsKey);
  recordHistory('remove', 'skill', skillId, agentId, scope, result.targetPath, result.backupId, 'success', { removed: result.removed });
  return result;
}

export function restoreSkillBackup({ backupId, skillId, agentId, scope = 'global', workspacePath = null }) {
  const restored = restoreBackup(backupId);
  recordHistory('rollback', 'skill', skillId || 'unknown', agentId || null, scope, restored.restoredTo, backupId, 'success', restored);
  return restored;
}

export function listCollections() {
  const db = openDatabase();
  const skillsMap = new Map(listSkills().map((s) => [s.id, s]));
  return db.prepare('SELECT * FROM collections ORDER BY name ASC').all().map((row) => {
    const skillIds = JSON.parse(row.skill_ids_json || '[]');
    const resolvedSkills = skillIds.map((id) => skillsMap.get(id)).filter(Boolean);
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category,
      skillIds,
      availableSkillCount: resolvedSkills.length,
      missingSkillIds: skillIds.filter((id) => !skillsMap.has(id)),
      recommendedMcpIds: JSON.parse(row.recommended_mcp_ids_json || '[]'),
      targetRoles: JSON.parse(row.target_roles_json || '[]'),
    };
  });
}

export function listInstallationHistory(limit = 100) {
  const db = openDatabase();
  return db.prepare('SELECT * FROM installation_history ORDER BY id DESC LIMIT ?').all(limit).map((row) => ({
    ...row,
    details: JSON.parse(row.details_json || '{}'),
  }));
}

export function recordHistory(action, entityType, entityId, agentId, scope, targetPath, backupId, status, details = {}, errorMessage = null) {
  const db = openDatabase();
  db.prepare(`
    INSERT INTO installation_history (action, entity_type, entity_id, agent_id, scope, target_path, backup_id, status, details_json, error_message, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(action, entityType, entityId, agentId, scope, targetPath, backupId, status, JSON.stringify(details), errorMessage, new Date().toISOString());
}
