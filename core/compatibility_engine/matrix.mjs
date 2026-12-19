import { openDatabase } from '../../database/db.mjs';

export function recordCompatibilityResult({ agentId, capability, status, evidence = '', testedInIsolation = true }) {
  const db = openDatabase();
  db.prepare(`
    INSERT INTO compatibility_results (agent_id, capability, status, evidence, tested_in_isolation, tested_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(agent_id, capability) DO UPDATE SET
      status = excluded.status,
      evidence = excluded.evidence,
      tested_in_isolation = excluded.tested_in_isolation,
      tested_at = excluded.tested_at
  `).run(agentId, capability, status, evidence, testedInIsolation ? 1 : 0, new Date().toISOString());
}

export function getCompatibilityMatrix() {
  const db = openDatabase();
  const agents = db.prepare('SELECT id, name, priority_tier, detected, support_level, capabilities_json FROM agents ORDER BY priority_tier ASC, name ASC').all();
  const results = db.prepare('SELECT * FROM compatibility_results').all();
  const byAgent = new Map();
  for (const r of results) {
    if (!byAgent.has(r.agent_id)) byAgent.set(r.agent_id, {});
    byAgent.get(r.agent_id)[r.capability] = { status: r.status, evidence: r.evidence, testedInIsolation: Boolean(r.tested_in_isolation), testedAt: r.tested_at };
  }
  return agents.map((a) => ({
    id: a.id,
    name: a.name,
    priorityTier: a.priority_tier,
    detected: Boolean(a.detected),
    supportLevel: a.support_level,
    declaredCapabilities: JSON.parse(a.capabilities_json || '{}'),
    verifiedTests: byAgent.get(a.id) || {},
  }));
}
