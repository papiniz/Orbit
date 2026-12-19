import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootstrapOrbit } from '../cli/commands.mjs';
import { getSystemInfo } from '../../adapters/platforms/os_adapter.mjs';
import { getSchemaVersion } from '../../database/db.mjs';
import { getOrbitDataDir } from '../../core/paths.mjs';
import { getAllSettings, setSetting } from '../../core/config_manager.mjs';
import { listBackups, restoreBackup } from '../../core/backup_manager.mjs';
import { detectAllAgents, getAgentStatus, runCompatibilityCheck } from '../../core/agent_manager/manager.mjs';
import { listSkills, getSkillFacets, inspectSkill, installSkillToAgent, installSkillMultiAgent, removeSkillFromAgent, restoreSkillBackup, listCollections, listInstallationHistory } from '../../core/skill_manager/manager.mjs';
import { listRepositories, getRepositoryStats, searchGitHubTopic } from '../../core/repository_engine/discovery.mjs';
import { listMcpServers, inspectMcpServer, installMcpToAgent, removeMcpFromAgent, checkMcpHealth } from '../../core/mcp_manager/manager.mjs';
import { listPlugins, installPlugin, setPluginEnabled, removePlugin, checkPluginHealth } from '../../core/plugin_manager/manager.mjs';
import { detectDependencies, listCachedDependencies } from '../../core/dependency_manager/manager.mjs';
import { listSecurityReports, scanDirectory } from '../../core/security_engine/scanner.mjs';
import { getTokenAnalyticsSummary, optimizeContextForTask } from '../../core/token_engine/engine.mjs';
import { evaluateArtifactQuality, DESIGN_PRINCIPLES_REFERENCES } from '../../core/quality_engine/engine.mjs';
import { getCompatibilityMatrix } from '../../core/compatibility_engine/matrix.mjs';
import { scanProjectContext } from '../../intelligence/project_intelligence/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        req.destroy();
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const method = req.method || 'GET';
  const pathname = url.pathname;

  if (method === 'GET' && pathname === '/api/overview') {
    const agents = detectAllAgents({ persist: true });
    const skills = listSkills();
    const mcp = listMcpServers();
    const plugins = listPlugins();
    const deps = listCachedDependencies();
    const history = listInstallationHistory(10);
    const security = listSecurityReports(10);
    const tokenStats = getTokenAnalyticsSummary();
    const repoStats = getRepositoryStats();

    return sendJson(res, 200, {
      system: getSystemInfo(),
      dataDir: getOrbitDataDir(),
      schemaVersion: getSchemaVersion(),
      agents: { total: agents.length, detected: agents.filter((a) => a.detected).length, list: agents },
      skills: { total: skills.length, installed: skills.filter((s) => s.installed).length },
      mcp: { total: mcp.length, configured: mcp.filter((m) => m.installed).length },
      plugins: { total: plugins.length, installed: plugins.filter((p) => p.installed).length },
      dependencies: { total: deps.length, detected: deps.filter((d) => d.detected).length, missing: deps.filter((d) => !d.detected).map((d) => d.id) },
      repositories: repoStats,
      security: { recentCount: security.length, blockedCount: security.filter((s) => !s.passed).length },
      tokenStats,
      recentHistory: history,
    });
  }

  if (method === 'GET' && pathname === '/api/agents') {
    return sendJson(res, 200, { agents: detectAllAgents({ persist: true }), matrix: getCompatibilityMatrix() });
  }
  const agentDetailMatch = pathname.match(/^\/api\/agents\/([a-z0-9_-]+)$/i);
  if (method === 'GET' && agentDetailMatch) {
    return sendJson(res, 200, getAgentStatus(agentDetailMatch[1], url.searchParams.get('workspace') || null));
  }
  const agentCheckMatch = pathname.match(/^\/api\/agents\/([a-z0-9_-]+)\/check$/i);
  if (method === 'POST' && agentCheckMatch) {
    const body = await readBody(req);
    return sendJson(res, 200, runCompatibilityCheck(agentCheckMatch[1], body.workspacePath || null));
  }

  if (method === 'GET' && pathname === '/api/skills') {
    const skills = listSkills({
      category: url.searchParams.get('category') || null,
      subcategory: url.searchParams.get('subcategory') || null,
      agentId: url.searchParams.get('agent') || null,
      search: url.searchParams.get('q') || null,
      license: url.searchParams.get('license') || null,
      repo: url.searchParams.get('repo') || null,
      risk: url.searchParams.get('risk') || null,
      verifiedOnly: url.searchParams.get('verified') === '1',
    });
    return sendJson(res, 200, { skills, facets: getSkillFacets() });
  }
  const skillDetailMatch = pathname.match(/^\/api\/skills\/([a-z0-9._-]+)$/i);
  if (method === 'GET' && skillDetailMatch) {
    return sendJson(res, 200, inspectSkill(skillDetailMatch[1]));
  }
  if (method === 'POST' && pathname === '/api/skills/install') {
    const body = await readBody(req);
    const agentIds = Array.isArray(body.agentIds) ? body.agentIds : (body.agentId ? [body.agentId] : []);
    if (!body.skillId || agentIds.length === 0) {
      return sendJson(res, 400, { error: 'skillId and at least one agentId are required.' });
    }
    const results = agentIds.length === 1
      ? [installSkillToAgent({ skillId: body.skillId, agentId: agentIds[0], scope: body.scope || 'global', workspacePath: body.workspacePath || null })]
      : installSkillMultiAgent({ skillId: body.skillId, agentIds, scope: body.scope || 'global', workspacePath: body.workspacePath || null });
    return sendJson(res, 200, { results });
  }
  if (method === 'POST' && pathname === '/api/skills/remove') {
    const body = await readBody(req);
    return sendJson(res, 200, removeSkillFromAgent({
      skillId: body.skillId,
      agentId: body.agentId,
      scope: body.scope || 'global',
      workspacePath: body.workspacePath || null,
    }));
  }
  if (method === 'POST' && pathname === '/api/skills/restore') {
    const body = await readBody(req);
    return sendJson(res, 200, restoreSkillBackup(body));
  }

  if (method === 'GET' && pathname === '/api/collections') {
    return sendJson(res, 200, { collections: listCollections() });
  }
  if (method === 'POST' && pathname === '/api/collections/install') {
    const body = await readBody(req);
    const collection = listCollections().find((c) => c.id === body.collectionId);
    if (!collection) return sendJson(res, 404, { error: 'Collection not found' });
    const agentIds = Array.isArray(body.agentIds) ? body.agentIds : [];
    if (agentIds.length === 0) return sendJson(res, 400, { error: 'Select at least one agent.' });
    const results = [];
    for (const skillId of collection.skillIds) {
      results.push({ skillId, results: installSkillMultiAgent({ skillId, agentIds, scope: body.scope || 'global', workspacePath: body.workspacePath || null }) });
    }
    return sendJson(res, 200, { collectionId: collection.id, results });
  }

  if (method === 'GET' && pathname === '/api/repositories') {
    return sendJson(res, 200, {
      repositories: listRepositories({ category: url.searchParams.get('category') || null, repoType: url.searchParams.get('type') || null, search: url.searchParams.get('q') || null }),
      stats: getRepositoryStats(),
    });
  }
  if (method === 'GET' && pathname === '/api/repositories/discover') {
    const q = url.searchParams.get('q') || 'agent skills';
    return sendJson(res, 200, await searchGitHubTopic(q, { perPage: 10 }));
  }

  if (method === 'GET' && pathname === '/api/mcp') {
    return sendJson(res, 200, {
      servers: listMcpServers({ category: url.searchParams.get('category') || null, agentId: url.searchParams.get('agent') || null, search: url.searchParams.get('q') || null }),
    });
  }
  if (method === 'POST' && pathname === '/api/mcp/install') {
    const body = await readBody(req);
    return sendJson(res, 200, installMcpToAgent({ mcpId: body.mcpId, agentId: body.agentId, scope: body.scope || 'global', workspacePath: body.workspacePath || null, env: body.env || {} }));
  }
  if (method === 'POST' && pathname === '/api/mcp/remove') {
    const body = await readBody(req);
    return sendJson(res, 200, removeMcpFromAgent({ mcpId: body.mcpId, agentId: body.agentId, scope: body.scope || 'global', workspacePath: body.workspacePath || null }));
  }
  const mcpHealthMatch = pathname.match(/^\/api\/mcp\/([a-z0-9._-]+)\/health$/i);
  if (method === 'POST' && mcpHealthMatch) {
    return sendJson(res, 200, checkMcpHealth(mcpHealthMatch[1]));
  }

  if (method === 'GET' && pathname === '/api/plugins') {
    return sendJson(res, 200, { plugins: listPlugins() });
  }
  if (method === 'POST' && pathname === '/api/plugins/action') {
    const body = await readBody(req);
    if (body.action === 'install') return sendJson(res, 200, installPlugin(body.pluginId));
    if (body.action === 'enable') return sendJson(res, 200, setPluginEnabled(body.pluginId, true));
    if (body.action === 'disable') return sendJson(res, 200, setPluginEnabled(body.pluginId, false));
    if (body.action === 'remove') return sendJson(res, 200, removePlugin(body.pluginId));
    if (body.action === 'health') return sendJson(res, 200, await checkPluginHealth(body.pluginId));
    return sendJson(res, 400, { error: 'Unknown plugin action' });
  }

  if (method === 'GET' && pathname === '/api/dependencies') {
    const refresh = url.searchParams.get('refresh') === '1';
    return sendJson(res, 200, { dependencies: refresh ? detectDependencies({ persist: true }) : listCachedDependencies() });
  }

  if (method === 'GET' && pathname === '/api/security') {
    return sendJson(res, 200, { reports: listSecurityReports(100), backups: listBackups(50) });
  }
  if (method === 'GET' && pathname === '/api/security/blacklist') {
    const blPath = path.resolve('marketplace/security/blacklist.json');
    const data = fs.existsSync(blPath) ? JSON.parse(fs.readFileSync(blPath, 'utf8')) : { entries: [] };
    return sendJson(res, 200, data);
  }
  if (method === 'POST' && pathname === '/api/security/scan') {
    const body = await readBody(req);
    const target = body.targetPath ? path.resolve(body.targetPath) : path.resolve('marketplace/skills');
    return sendJson(res, 200, scanDirectory(target, { entityType: 'dashboard-scan', entityId: path.basename(target), persist: true }));
  }
  if (method === 'POST' && pathname === '/api/backups/restore') {
    const body = await readBody(req);
    return sendJson(res, 200, restoreBackup(body.backupId));
  }

  if (method === 'GET' && pathname === '/api/history') {
    return sendJson(res, 200, { history: listInstallationHistory(150) });
  }

  if (method === 'GET' && pathname === '/api/tokens') {
    return sendJson(res, 200, getTokenAnalyticsSummary());
  }
  if (method === 'POST' && pathname === '/api/tokens/optimize') {
    const body = await readBody(req);
    return sendJson(res, 200, optimizeContextForTask({ task: body.task || '', rootPath: body.rootPath || null, chunks: body.chunks || null }));
  }

  if (method === 'GET' && pathname === '/api/quality/references') {
    return sendJson(res, 200, { references: DESIGN_PRINCIPLES_REFERENCES });
  }
  if (method === 'POST' && pathname === '/api/quality/check') {
    const body = await readBody(req);
    return sendJson(res, 200, evaluateArtifactQuality(body.content || '', { type: body.type || 'web-design' }));
  }

  if (method === 'POST' && pathname === '/api/project/scan') {
    const body = await readBody(req);
    return sendJson(res, 200, scanProjectContext(body.rootPath || process.cwd()));
  }

  if (method === 'GET' && pathname === '/api/settings') {
    return sendJson(res, 200, { settings: getAllSettings(), dataDir: getOrbitDataDir() });
  }
  if (method === 'POST' && pathname === '/api/settings') {
    const body = await readBody(req);
    for (const [k, v] of Object.entries(body.settings || {})) {
      setSetting(k, v);
    }
    return sendJson(res, 200, { ok: true, settings: getAllSettings() });
  }

  return sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
}

export function createOrbitServer() {
  bootstrapOrbit();

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url);
        return;
      }
      const requested = url.pathname === '/' ? '/index.html' : url.pathname;
      const safePath = path.resolve(PUBLIC_DIR, `.${requested}`);
      if (!safePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
        const indexPath = path.join(PUBLIC_DIR, 'index.html');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync(indexPath));
        return;
      }
      const ext = path.extname(safePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(fs.readFileSync(safePath));
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const port = Number.parseInt(process.env.ORBIT_PORT || '4177', 10);
  const host = '127.0.0.1';
  const server = createOrbitServer();
  server.listen(port, host, () => {
    console.log(`ORBIT Dashboard running at http://${host}:${port}`);
  });
}
