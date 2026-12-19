import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-api-test-'));
process.env.ORBIT_TEST_HOME = tmpHome;
process.env.ORBIT_DATA_DIR = path.join(tmpHome, 'orbit-data');

const { closeDatabase } = await import('../database/db.mjs');
const { createOrbitServer } = await import('../apps/dashboard/server.mjs');

const server = createOrbitServer();
let baseUrl = '';

test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  closeDatabase();
  fs.rmSync(tmpHome, { recursive: true, force: true });
});

test('dashboard serves HTML UI and real API endpoints', async () => {
  const html = await fetch(`${baseUrl}/`).then((r) => r.text());
  assert.ok(html.includes('<title>Orbit</title>'));
  const whiteLogo = await fetch(`${baseUrl}/assets/OrbitWhite.png`);
  assert.equal(whiteLogo.status, 200);
  const blackLogo = await fetch(`${baseUrl}/assets/OrbitBlack.png`);
  assert.equal(blackLogo.status, 200);
  const ico = await fetch(`${baseUrl}/assets/orbit.ico`);
  assert.equal(ico.status, 200);

  const overview = await fetch(`${baseUrl}/api/overview`).then((r) => r.json());
  assert.ok(overview.agents.total >= 20);
  assert.ok(overview.skills.total >= 700);
  assert.ok(overview.mcp.total >= 50);
  assert.ok(overview.repositories.total >= 49);

  const installRes = await fetch(`${baseUrl}/api/skills/install`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ skillId: 'frontend-design', agentIds: ['antigravity', 'opencode'], scope: 'global' }),
  }).then((r) => r.json());
  assert.equal(installRes.results.length, 2);
  assert.ok(installRes.results.every((x) => x.ok === true));

  const qaRes = await fetch(`${baseUrl}/api/quality/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'web-design', content: '<main><h1>Clean Product</h1></main>' }),
  }).then((r) => r.json());
  assert.equal(qaRes.passed, true);
});
