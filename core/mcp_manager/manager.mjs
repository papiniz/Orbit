import fs from 'node:fs';
import path from 'node:path';
import { openDatabase } from '../../database/db.mjs';
import { ORBIT_ROOT } from '../paths.mjs';
import { readJsonSafe } from '../config_manager.mjs';
import { getAgentAdapter } from '../../adapters/agents/registry.mjs';
import { findExecutable } from '../../adapters/agents/shared/helpers.mjs';
import { recordHistory } from '../skill_manager/manager.mjs';
import { getDependencyPlan } from '../dependency_manager/manager.mjs';

const MCP_CATALOG_PATH = path.join(ORBIT_ROOT, 'marketplace', 'mcp', 'catalog.json');

export function indexMcpCatalog() {
  if (!fs.existsSync(MCP_CATALOG_PATH)) return [];
  const items = readJsonSafe(MCP_CATALOG_PATH, []) || [];
  const db = openDatabase();
  const now = new Date().toISOString();

  for (const item of items) {
    db.prepare(`
      INSERT INTO mcp_servers (
        id, name, description, category, repository, publisher, version, license,
        install_method, transport, command, args_json, url, env_keys_json,
        dependencies_json, permissions_json, compatible_agents_json, config_schema_json,
        security_status, verification_status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        category = excluded.category,
        repository = excluded.repository,
        publisher = excluded.publisher,
        version = excluded.version,
        license = excluded.license,
        install_method = excluded.install_method,
        transport = excluded.transport,
        command = excluded.command,
        args_json = excluded.args_json,
        url = excluded.url,
        env_keys_json = excluded.env_keys_json,
        dependencies_json = excluded.dependencies_json,
        permissions_json = excluded.permissions_json,
        compatible_agents_json = excluded.compatible_agents_json,
        verification_status = excluded.verification_status,
        updated_at = excluded.updated_at
    `).run(
      item.id,
      item.name,
      item.description,
      item.category,
      item.repository || null,
      item.publisher || 'Community',
      item.version || 'latest',
      item.license || 'UNKNOWN',
      item.installMethod || 'npx',
      item.transport || 'stdio',
      item.command || null,
      JSON.stringify(item.args || []),
      item.url || null,
      JSON.stringify(item.envKeys || []),
      JSON.stringify(item.dependencies || []),
      JSON.stringify(item.permissions || []),
      JSON.stringify(item.compatibleAgents || []),
      JSON.stringify(item.configSchema || {}),
      item.securityStatus || 'reviewed',
      item.verificationStatus || 'cataloged',
      now
    );
  }
  return items;
}

function hydrateMcp(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    repository: row.repository,
    publisher: row.publisher,
    version: row.version,
    license: row.license,
    installMethod: row.install_method,
    transport: row.transport,
    command: row.command,
    args: JSON.parse(row.args_json || '[]'),
    url: row.url,
    envKeys: JSON.parse(row.env_keys_json || '[]'),
    dependencies: JSON.parse(row.dependencies_json || '[]'),
    permissions: JSON.parse(row.permissions_json || '[]'),
    compatibleAgents: JSON.parse(row.compatible_agents_json || '[]'),
    configSchema: JSON.parse(row.config_schema_json || '{}'),
    securityStatus: row.security_status,
    verificationStatus: row.verification_status,
    updatedAt: row.updated_at,
  };
}

export function listMcpServers({ category = null, agentId = null, search = null } = {}) {
  const db = openDatabase();
  let rows = db.prepare('SELECT * FROM mcp_servers ORDER BY category ASC, name ASC').all().map(hydrateMcp);
  const installed = db.prepare("SELECT * FROM installed_mcp WHERE status = 'configured'").all();
  const byId = new Map();
  for (const row of installed) {
    if (!byId.has(row.mcp_id)) byId.set(row.mcp_id, []);
    byId.get(row.mcp_id).push(row);
  }
  rows = rows.map((s) => ({ ...s, installations: byId.get(s.id) || [], installed: (byId.get(s.id) || []).length > 0 }));
  if (category) rows = rows.filter((s) => s.category === category);
  if (agentId) rows = rows.filter((s) => s.compatibleAgents.includes(agentId));
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((s) => s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
  }
  return rows;
}

export function inspectMcpServer(mcpId) {
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM mcp_servers WHERE id = ?').get(mcpId);
  if (!row) throw new Error(`MCP server not found: ${mcpId}`);
  const server = hydrateMcp(row);
  const deps = getDependencyPlan(server.dependencies);
  return { ...server, dependencyCheck: deps };
}

export function installMcpToAgent({ mcpId, agentId, scope = 'global', workspacePath = null, env = {} }) {
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM mcp_servers WHERE id = ?').get(mcpId);
  if (!row) throw new Error(`MCP server not found: ${mcpId}`);
  const server = hydrateMcp(row);
  const adapter = getAgentAdapter(agentId);
  if (!adapter) throw new Error(`Unknown agent adapter: ${agentId}`);
  if (!adapter.capabilities.mcp) {
    throw new Error(`${adapter.name} does not support automated MCP configuration.`);
  }

  const resolvedArgs = server.id === 'orbit-core'
    ? [path.join(ORBIT_ROOT, 'adapters', 'mcp', 'server.mjs')]
    : server.args;

  const serverConfig = server.transport === 'http' || server.transport === 'sse' || server.url
    ? { transport: server.transport, url: server.url, env }
    : { transport: 'stdio', command: server.command, args: resolvedArgs, env };

  const result = adapter.configureMcp({ serverId: server.id, serverConfig, scope, workspacePath });
  const wsKey = scope === 'workspace' ? (workspacePath ? path.resolve(workspacePath) : '') : '';
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO installed_mcp (mcp_id, agent_id, scope, workspace_path, config_path, backup_id, status, last_health_check, health_status, installed_at)
    VALUES (?, ?, ?, ?, ?, ?, 'configured', ?, 'unknown', ?)
    ON CONFLICT(mcp_id, agent_id, scope, workspace_path) DO UPDATE SET
      config_path = excluded.config_path,
      backup_id = excluded.backup_id,
      status = 'configured'
  `).run(mcpId, agentId, scope, wsKey, result.configPath, result.backupId, now, now);

  recordHistory('install', 'mcp', mcpId, agentId, scope, result.configPath, result.backupId, 'success', { transport: server.transport });
  return result;
}

export function removeMcpFromAgent({ mcpId, agentId, scope = 'global', workspacePath = null }) {
  const db = openDatabase();
  const adapter = getAgentAdapter(agentId);
  if (!adapter) throw new Error(`Unknown agent adapter: ${agentId}`);
  const result = adapter.removeMcp({ serverId: mcpId, scope, workspacePath });
  const wsKey = scope === 'workspace' ? (workspacePath ? path.resolve(workspacePath) : '') : '';
  db.prepare(`
    UPDATE installed_mcp SET status = 'removed', backup_id = ?
    WHERE mcp_id = ? AND agent_id = ? AND scope = ? AND workspace_path = ?
  `).run(result.backupId, mcpId, agentId, scope, wsKey);
  recordHistory('remove', 'mcp', mcpId, agentId, scope, result.configPath, result.backupId, 'success', { removed: result.removed });
  return result;
}

export function checkMcpHealth(mcpId) {
  const server = inspectMcpServer(mcpId);
  const checks = [];
  if (server.transport === 'http' || server.transport === 'sse') {
    checks.push({ name: 'url-defined', ok: Boolean(server.url && /^https?:\/\//.test(server.url)), detail: server.url || 'Missing URL' });
  } else {
    const execHit = server.command ? findExecutable([server.command]) : null;
    checks.push({ name: 'command-available', ok: Boolean(execHit), detail: execHit || `Command not found on PATH: ${server.command}` });
  }
  const missingDeps = server.dependencyCheck.missing || [];
  checks.push({ name: 'dependencies', ok: missingDeps.length === 0, detail: missingDeps.length === 0 ? 'All detected' : `Missing: ${missingDeps.map((d) => d.id).join(', ')}` });

  return {
    mcpId,
    ok: checks.every((c) => c.ok),
    status: checks.every((c) => c.ok) ? 'ready' : 'degraded',
    checks,
    checkedAt: new Date().toISOString(),
  };
}
