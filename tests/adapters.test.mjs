import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-adapters-test-'));
const tmpWorkspace = path.join(tmpHome, 'sample-workspace');
fs.mkdirSync(tmpWorkspace, { recursive: true });
process.env.ORBIT_TEST_HOME = tmpHome;
process.env.ORBIT_DATA_DIR = path.join(tmpHome, 'orbit-data');

const { closeDatabase } = await import('../database/db.mjs');
const { getAgentAdapter, listAgentAdapters, registerAgentAdapter } = await import('../adapters/agents/registry.mjs');
const { restoreBackup } = await import('../core/backup_manager.mjs');

const skillFixtureDir = path.resolve('marketplace/skills/web-design/frontend-design');

test.after(() => {
  closeDatabase();
  fs.rmSync(tmpHome, { recursive: true, force: true });
});

test('registry exposes 20 adapters and supports extensibility', () => {
  const list = listAgentAdapters();
  assert.ok(list.length >= 20, `Expected >=20 adapters, got ${list.length}`);
  const custom = { id: 'custom-test-agent', name: 'Custom', detect: () => ({ id: 'custom-test-agent', detected: false }) };
  registerAgentAdapter(custom);
  assert.equal(getAgentAdapter('custom-test-agent').name, 'Custom');
});

for (const agentId of ['antigravity', 'opencode', 'kimi', 'claude', 'codex', 'gemini-cli', 'cursor', 'windsurf']) {
  test(`isolated lifecycle for ${agentId}: global & workspace skill install, verify, update, remove, rollback`, () => {
    const adapter = getAgentAdapter(agentId);
    assert.ok(adapter, `Missing adapter ${agentId}`);

    if (adapter.capabilities.globalSkills) {
      const inst = adapter.installSkill({ skillId: 'frontend-design', sourceDir: skillFixtureDir, scope: 'global' });
      assert.equal(inst.ok, true);
      assert.equal(inst.verification.ok, true);
      assert.ok(fs.existsSync(path.join(inst.targetPath, 'SKILL.md')));

      const listed = adapter.listInstalledSkills({ scope: 'global' });
      assert.ok(listed.some((s) => s.id === 'frontend-design'));

      const upd = adapter.updateSkill({ skillId: 'frontend-design', sourceDir: skillFixtureDir, scope: 'global' });
      assert.equal(upd.ok, true);

      const rem = adapter.removeSkill({ skillId: 'frontend-design', scope: 'global' });
      assert.equal(rem.removed, true);
      assert.equal(fs.existsSync(inst.targetPath), false);

      // Rollback removal restores installed skill
      restoreBackup(rem.backupId);
      assert.ok(fs.existsSync(path.join(inst.targetPath, 'SKILL.md')));
    }

    if (adapter.capabilities.workspaceSkills) {
      const wsInst = adapter.installSkill({
        skillId: 'frontend-design',
        sourceDir: skillFixtureDir,
        scope: 'workspace',
        workspacePath: tmpWorkspace,
      });
      assert.equal(wsInst.ok, true);
      assert.ok(wsInst.targetPath.startsWith(tmpWorkspace));
      assert.equal(adapter.verifySkill({ skillId: 'frontend-design', scope: 'workspace', workspacePath: tmpWorkspace }).ok, true);
    }
  });
}

test('Antigravity MCP config merge preserves unrelated entries and supports removal', () => {
  const ag = getAgentAdapter('antigravity');
  const paths = ag.getPaths();
  fs.mkdirSync(path.dirname(paths.globalMcpConfigPath), { recursive: true });
  fs.writeFileSync(paths.globalMcpConfigPath, JSON.stringify({ mcpServers: { existing: { command: 'node', args: ['keep.js'] } } }, null, 2));

  const res = ag.configureMcp({
    serverId: 'orbit-test',
    serverConfig: { transport: 'stdio', command: 'node', args: ['server.mjs'] },
    scope: 'global',
  });
  assert.equal(res.ok, true);
  const parsed = JSON.parse(fs.readFileSync(paths.globalMcpConfigPath, 'utf8'));
  assert.ok(parsed.mcpServers.existing, 'Existing MCP entry must be preserved');
  assert.ok(parsed.mcpServers['orbit-test'], 'New MCP entry must exist');

  ag.removeMcp({ serverId: 'orbit-test', scope: 'global' });
  const after = JSON.parse(fs.readFileSync(paths.globalMcpConfigPath, 'utf8'));
  assert.ok(after.mcpServers.existing);
  assert.equal(after.mcpServers['orbit-test'], undefined);
});

test('OpenCode MCP uses official mcp.servers local/remote schema and preserves existing config', () => {
  const oc = getAgentAdapter('opencode');
  const paths = oc.getPaths();
  fs.mkdirSync(path.dirname(paths.globalMcpConfigPath), { recursive: true });
  fs.writeFileSync(paths.globalMcpConfigPath, JSON.stringify({ theme: 'dark' }, null, 2));

  oc.configureMcp({ serverId: 'ctx7', serverConfig: { transport: 'stdio', command: 'npx', args: ['-y', '@upstash/context7-mcp'] }, scope: 'global' });
  const parsed = JSON.parse(fs.readFileSync(paths.globalMcpConfigPath, 'utf8'));
  assert.equal(parsed.theme, 'dark');
  assert.equal(parsed.mcp.servers.ctx7.type, 'local');
  assert.deepEqual(parsed.mcp.servers.ctx7.command, ['npx', '-y', '@upstash/context7-mcp']);

  oc.configureMcp({ serverId: 'figma', serverConfig: { transport: 'http', url: 'https://mcp.figma.com/mcp' }, scope: 'global' });
  const parsed2 = JSON.parse(fs.readFileSync(paths.globalMcpConfigPath, 'utf8'));
  assert.equal(parsed2.mcp.servers.figma.type, 'remote');
  assert.equal(parsed2.mcp.servers.figma.url, 'https://mcp.figma.com/mcp');
});

test('Codex adapter honestly refuses automated TOML MCP mutation', () => {
  const codex = getAgentAdapter('codex');
  assert.equal(codex.capabilities.mcp, false);
  assert.throws(() => codex.configureMcp({ serverId: 'x', serverConfig: { command: 'node' } }));
});

test('Antigravity plugin bundle installation validates plugin.json', () => {
  const ag = getAgentAdapter('antigravity');
  const plugSrc = path.join(tmpHome, 'sample-ag-plugin');
  fs.mkdirSync(plugSrc, { recursive: true });
  fs.writeFileSync(path.join(plugSrc, 'plugin.json'), JSON.stringify({ name: 'orbit-sample-ag' }));
  const res = ag.installPluginBundle({ pluginId: 'orbit-sample-ag', sourceDir: plugSrc });
  assert.equal(res.ok, true);
  assert.ok(fs.existsSync(path.join(res.targetPath, 'plugin.json')));
});
