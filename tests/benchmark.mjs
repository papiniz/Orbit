import { indexSkillCatalog, listSkills } from '../core/skill_manager/manager.mjs';
import { indexMcpCatalog } from '../core/mcp_manager/manager.mjs';
import { optimizeContextForTask } from '../core/token_engine/engine.mjs';
import { estimateTokens } from '../core/skill_manager/manifest.mjs';
import fs from 'node:fs';
import path from 'node:path';

indexSkillCatalog();
indexMcpCatalog();

const allSkills = listSkills();
const totalCatalogTokens = allSkills.reduce((sum, s) => sum + (s.tokenEstimate || 0), 0);

const tasks = [
  'Build a responsive SaaS web dashboard with accessibility and visual QA',
  'Design a procedural Blender Geometry Nodes rock asset with PBR textures',
  'Architect a Unity multiplayer gameplay state machine with profiling',
  'Audit Node.js API for path traversal and prompt injection vulnerabilities',
];

const sampleDoc = fs.readFileSync(path.resolve('marketplace/skills/web-design/frontend-design/SKILL.md'), 'utf8');
const dupChunks = [
  { id: 'doc-1', text: sampleDoc },
  { id: 'doc-2', text: sampleDoc },
  { id: 'doc-3', text: `${sampleDoc}\n\n\n\n` },
];

console.log('=== ORBIT Context & Routing Benchmark (Estimated chars/4, NOT billed API tokens) ===');
console.log(`Catalog baseline (load ALL ${allSkills.length} skills): ~${totalCatalogTokens} estimated tokens\n`);

for (const task of tasks) {
  const res = optimizeContextForTask({ task, chunks: dupChunks, persist: false });
  const selectedTokens = res.selectedSkills.reduce((s, x) => s + (x.tokenEstimate || 0), 0);
  const delta = totalCatalogTokens - selectedTokens;
  console.log(`Task: "${task}"`);
  console.log(`  Domain: ${res.primaryDomain}`);
  console.log(`  Selected skills (${res.selectedSkills.length}/${allSkills.length}): ${res.selectedSkills.map((s) => s.id).join(', ')}`);
  console.log(`  Estimated skill tokens: ${selectedTokens} vs ${totalCatalogTokens} (delta: ${delta} chars/4 est.)`);
  console.log(`  Deduplicated chunks removed: ${res.duplicateCount} (chunk raw=${res.rawTokens}, opt=${res.optimizedTokens}, estSaved=${res.savedTokens})\n`);
}
console.log(`Raw single-doc tokens (est.): ${estimateTokens(sampleDoc)}`);
