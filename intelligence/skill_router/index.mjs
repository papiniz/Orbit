import { classifyTask } from '../task_classifier/index.mjs';
import { listSkills } from '../../core/skill_manager/manager.mjs';

const DOMAIN_TO_CATEGORIES = {
  'web-design': ['web-design', 'graphic-brand-design'],
  frontend: ['web-design', 'qa-testing', 'software-engineering'],
  backend: ['software-engineering', 'data-ai-ml', 'devops-cloud'],
  'software-engineering': ['software-engineering', 'qa-testing'],
  'game-development': ['game-development', '3d-design'],
  '3d-design': ['3d-design', 'graphic-brand-design'],
  'graphic-design': ['graphic-brand-design', 'web-design'],
  engineering: ['software-engineering', 'security-re'],
  'research-productivity': ['docs-writing-office', 'product-strategy'],
  'security-re': ['security-re', 'software-engineering'],
};

export function routeSkillsForTask(taskText, { maxSkills = 5 } = {}) {
  const classification = classifyTask(taskText);
  const lower = String(taskText || '').toLowerCase();
  const topScore = classification.domains[0]?.score || 0;
  const activeDomains = classification.domains.filter((d, idx) => idx === 0 || (d.score >= 2 && d.score >= topScore * 0.5)).slice(0, 2);
  const preferredCats = new Set(
    activeDomains.flatMap((d) => DOMAIN_TO_CATEGORIES[d.domain] || [d.domain])
  );
  const taskWords = new Set(lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
  const stopWords = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'build', 'design', 'create', 'make', 'audit', 'app', 'use', 'your', 'into', 'are', 'how']);
  const meaningfulTerms = Array.from(taskWords).filter((w) => !stopWords.has(w));
  const allSkills = listSkills();
  const ranked = [];

  for (const skill of allSkills) {
    let score = 0;
    const idClean = skill.id.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const nameClean = skill.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const descClean = String(skill.description || '').toLowerCase();
    const idWords = idClean.split(' ').filter((w) => w.length >= 3);

    if (preferredCats.has(skill.category)) score += 4;
    if (skill.securityStatus === 'critical') score -= 2;

    for (const term of meaningfulTerms) {
      if (idWords.includes(term)) score += 5;
      else if (nameClean.includes(term) && term.length >= 4) score += 3;
      else if (descClean.includes(term) && term.length >= 4) score += 1;
    }

    for (const tag of skill.tags || []) {
      const tLow = tag.toLowerCase();
      if (tLow.length >= 4 && taskWords.has(tLow)) score += 2;
    }

    if (score >= 4 && (skill.tokenEstimate || 0) >= 80) {
      ranked.push({
        id: skill.id,
        name: skill.name,
        category: skill.category,
        score,
        tokenEstimate: skill.tokenEstimate,
        description: skill.description,
      });
    }
  }

  ranked.sort((a, b) => b.score - a.score || (b.tokenEstimate > 200 ? 1 : -1) - (a.tokenEstimate > 200 ? 1 : -1) || a.id.localeCompare(b.id));
  const selected = ranked.slice(0, maxSkills);
  const skipped = allSkills.length - selected.length;
  const loadedTokens = selected.reduce((sum, s) => sum + (s.tokenEstimate || 0), 0);
  const allTokens = allSkills.reduce((sum, s) => sum + (s.tokenEstimate || 0), 0);

  return {
    primaryDomain: classification.primaryDomain,
    selectedSkills: selected,
    skippedSkillsCount: Math.max(0, skipped),
    progressiveDisclosure: {
      stage: 'metadata-only-until-selected',
      estimatedSelectedTokens: loadedTokens,
      estimatedAllCatalogTokens: allTokens,
      measurementType: 'estimated',
      note: 'Token figures are character-length estimates (chars/4), not provider-billed token counts.',
    },
  };
}
