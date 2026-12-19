import { classifyTask } from '../task_classifier/index.mjs';
import { listMcpServers } from '../../core/mcp_manager/manager.mjs';

const DOMAIN_MCP_CATEGORIES = {
  'web-design': ['design', 'web-browser'],
  frontend: ['web-browser', 'design', 'documentation'],
  backend: ['database', 'development', 'documentation'],
  'software-engineering': ['git', 'documentation', 'development'],
  'game-development': ['development', 'documentation'],
  '3d-design': ['engineering', 'documentation'],
  'graphic-design': ['design'],
  engineering: ['engineering', 'documentation'],
  'research-productivity': ['research', 'documentation', 'productivity'],
  'security-re': ['engineering', 'filesystem'],
};

export function routeToolsForTask(taskText, { maxTools = 4 } = {}) {
  const classification = classifyTask(taskText);
  const lower = String(taskText || '').toLowerCase();
  const preferredCats = new Set(DOMAIN_MCP_CATEGORIES[classification.primaryDomain] || ['development']);
  const servers = listMcpServers();

  const scored = servers.map((s) => {
    let score = preferredCats.has(s.category) ? 2 : 0;
    if (lower.includes(s.id.toLowerCase())) score += 5;
    if (lower.includes(s.name.toLowerCase().split(' ')[0])) score += 3;
    if (s.verificationStatus === 'verified' || s.verificationStatus === 'reviewed') score += 1;
    return { id: s.id, name: s.name, category: s.category, score, transport: s.transport, verificationStatus: s.verificationStatus };
  }).filter((s) => s.score >= 2);

  scored.sort((a, b) => b.score - a.score);
  return {
    primaryDomain: classification.primaryDomain,
    recommendedTools: scored.slice(0, maxTools),
    suppressedCount: Math.max(0, servers.length - Math.min(scored.length, maxTools)),
  };
}
