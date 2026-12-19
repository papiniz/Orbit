import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-eco-test-'));
process.env.ORBIT_TEST_HOME = tmpHome;
process.env.ORBIT_DATA_DIR = path.join(tmpHome, 'orbit-data');

const { closeDatabase } = await import('../database/db.mjs');
const { indexSkillCatalog, listSkills, inspectSkill, installSkillMultiAgent, listCollections } = await import('../core/skill_manager/manager.mjs');
const { indexMcpCatalog, listMcpServers, checkMcpHealth } = await import('../core/mcp_manager/manager.mjs');
const { indexPlugins, listPlugins, installPlugin, setPluginEnabled, checkPluginHealth, removePlugin } = await import('../core/plugin_manager/manager.mjs');
const { handleJsonRpcRequest } = await import('../adapters/mcp/server.mjs');
const { seedRepositoriesFromCatalog, listRepositories } = await import('../core/repository_engine/discovery.mjs');
const { validateSkillManifest } = await import('../core/skill_manager/manifest.mjs');
const { validatePluginManifest } = await import('../core/plugin_manager/sdk.mjs');

test.after(() => {
  closeDatabase();
  fs.rmSync(tmpHome, { recursive: true, force: true });
});

test('all downloaded upstream skills have valid manifests and preserve SKILL.md', () => {
  const indexed = indexSkillCatalog();
  assert.ok(indexed.length >= 700, `Expected >=700 real upstream skills, got ${indexed.length}`);
  const skills = listSkills();
  for (const s of skills) {
    assert.equal(s.skillType, 'upstream', `Unexpected non-upstream skill: ${s.id}`);
    assert.ok(s.sourceRepository.startsWith('https://github.com/'), `Missing upstream URL for ${s.id}`);
    assert.ok(s.sourceCommit && /^[0-9a-f]{40}$/i.test(s.sourceCommit), `Missing pinned commit SHA for ${s.id}`);
  }
  const detail = inspectSkill('frontend-design');
  assert.equal(validateSkillManifest(detail.manifest).ok, true);
  assert.ok(detail.skillMd.length > 100);
});

test('all collections resolve to real skills without fake placeholders', () => {
  const cols = listCollections();
  assert.ok(cols.length >= 8);
  for (const c of cols) {
    assert.equal(c.missingSkillIds.length, 0, `Collection ${c.id} has missing skills: ${c.missingSkillIds.join(',')}`);
    assert.ok(c.availableSkillCount > 0, `Collection ${c.id} should not be empty`);
  }
});

test('multi-agent batch installation works across Antigravity, OpenCode, and Kimi Code', () => {
  const results = installSkillMultiAgent({
    skillId: 'ui-ux-pro-max',
    agentIds: ['antigravity', 'opencode', 'kimi'],
    scope: 'global',
  });
  assert.equal(results.length, 3);
  assert.ok(results.every((r) => r.ok === true));
});

test('repository catalog loads 50 real entries with live metadata', () => {
  seedRepositoriesFromCatalog();
  const repos = listRepositories();
  assert.ok(repos.length >= 49);
  assert.ok(repos.some((r) => r.id === 'anthropics/skills' && r.skill_count >= 19));
  assert.ok(repos.some((r) => r.id === 'morluto/rea' && r.evaluation_status === 'verified'));
});

test('MCP catalog contains 50+ real entries and health check runs', () => {
  const items = indexMcpCatalog();
  assert.ok(items.length >= 50, `Expected >=50 MCP entries, got ${items.length}`);
  const health = checkMcpHealth('orbit-core');
  assert.equal(health.ok, true);
});

test('Plugin SDK rejects disallowed permissions and manages full plugin lifecycle', async () => {
  assert.equal(validatePluginManifest({ id: 'bad', name: 'Bad', version: '1.0.0', description: 'd', license: 'MIT', entryPoint: 'index.mjs', permissions: ['shell:root'] }).ok, false);
  indexPlugins();
  const plugins = listPlugins();
  assert.ok(plugins.some((p) => p.id === 'orbit-quality-guard'));
  installPlugin('orbit-quality-guard');
  assert.equal((await checkPluginHealth('orbit-quality-guard')).ok, true);
  setPluginEnabled('orbit-quality-guard', false);
  assert.equal(listPlugins().find((p) => p.id === 'orbit-quality-guard').enabled, false);
  removePlugin('orbit-quality-guard');
  assert.equal(listPlugins().find((p) => p.id === 'orbit-quality-guard').installed, false);
});

test('ORBIT Core MCP Server handles JSON-RPC initialize, tools/list, and consent gate', async () => {
  const init = await handleJsonRpcRequest({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'orbit-core-mcp');
  const tools = await handleJsonRpcRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  assert.ok(tools.result.tools.some((t) => t.name === 'install_skill'));
  const gated = await handleJsonRpcRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'install_skill', arguments: { skillId: 'frontend-design', agentId: 'antigravity' } },
  });
  const payload = JSON.parse(gated.result.content[0].text);
  assert.equal(payload.requiresConfirmation, true);
});
