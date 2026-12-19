import { listAgentAdapters, getAgentAdapter } from '../../adapters/agents/registry.mjs';
import { openDatabase } from '../../database/db.mjs';

export function detectAllAgents({ persist = true } = {}) {
  const now = new Date().toISOString();
  const db = persist ? openDatabase() : null;
  const results = [];

  for (const adapter of listAgentAdapters()) {
    const info = adapter.detect();
    info.lastCheckedAt = now;
    results.push(info);

    if (db) {
      db.prepare(`
        INSERT INTO agents (
          id, name, vendor, priority_tier, detected, version, install_path,
          global_skills_path, workspace_skills_rel, mcp_config_path, plugins_path,
          support_level, capabilities_json, last_checked_at, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          detected = excluded.detected,
          version = excluded.version,
          install_path = excluded.install_path,
          global_skills_path = excluded.global_skills_path,
          workspace_skills_rel = excluded.workspace_skills_rel,
          mcp_config_path = excluded.mcp_config_path,
          plugins_path = excluded.plugins_path,
          support_level = excluded.support_level,
          capabilities_json = excluded.capabilities_json,
          last_checked_at = excluded.last_checked_at,
          notes = excluded.notes
      `).run(
        info.id,
        info.name,
        info.vendor,
        info.priorityTier,
        info.detected ? 1 : 0,
        info.version || null,
        info.installPath || null,
        info.paths?.globalSkillsDir || null,
        info.paths?.workspaceSkillsRel || null,
        info.paths?.globalMcpConfigPath || null,
        info.paths?.pluginsDir || null,
        info.supportLevel,
        JSON.stringify(info.capabilities),
        now,
        info.notes || null
      );
    }
  }

  return results.sort((a, b) => a.priorityTier - b.priorityTier || (b.detected - a.detected) || a.name.localeCompare(b.name));
}

export function getAgentStatus(agentId, workspacePath = null) {
  const adapter = getAgentAdapter(agentId);
  if (!adapter) throw new Error(`Unknown agent adapter: ${agentId}`);
  const det = adapter.detect();
  const globalSkills = adapter.capabilities.globalSkills ? adapter.listInstalledSkills({ scope: 'global' }) : [];
  const workspaceSkills = (workspacePath && adapter.capabilities.workspaceSkills)
    ? adapter.listInstalledSkills({ scope: 'workspace', workspacePath })
    : [];
  const mcpGlobal = adapter.capabilities.mcp ? adapter.listConfiguredMcp({ scope: 'global' }) : [];
  const health = adapter.healthCheck(workspacePath);
  return {
    ...det,
    globalSkills,
    workspaceSkills,
    mcpGlobal,
    health,
  };
}

export function runCompatibilityCheck(agentId, workspacePath = null) {
  const adapter = getAgentAdapter(agentId);
  if (!adapter) throw new Error(`Unknown agent adapter: ${agentId}`);
  const health = adapter.healthCheck(workspacePath);
  const det = adapter.detect();
  return {
    agentId: det.id,
    name: det.name,
    detected: det.detected,
    version: det.version,
    supportLevel: det.supportLevel,
    capabilities: det.capabilities,
    health,
  };
}
