const DOMAIN_PATTERNS = [
  { domain: 'web-design', keywords: ['ui', 'ux', 'design', 'css', 'tailwind', 'landing', 'layout', 'typography', 'responsive', 'accessibility', 'a11y', 'motion', 'animation', 'hero', 'navbar', 'figma', 'dashboard', 'website', 'web', 'tasarım', 'arayüz'] },
  { domain: 'frontend', keywords: ['react', 'next', 'vue', 'svelte', 'component', 'frontend', 'vite', 'dom', 'browser', 'playwright', 'spa', 'hook', 'state'] },
  { domain: 'backend', keywords: ['api', 'rest', 'graphql', 'server', 'backend', 'postgres', 'sqlite', 'redis', 'mongodb', 'auth', 'jwt', 'queue', 'microservice', 'sql', 'database'] },
  { domain: 'software-engineering', keywords: ['refactor', 'architecture', 'solid', 'test', 'debug', 'performance', 'clean code', 'review', 'ci/cd', 'git', 'memory', 'concurrency', 'mimari'] },
  { domain: 'game-development', keywords: ['unity', 'unreal', 'godot', 'shader', 'gameplay', 'pathfinding', 'physics', 'multiplayer', 'level design', 'game', 'oyun'] },
  { domain: '3d-design', keywords: ['blender', 'maya', '3ds max', 'cinema 4d', 'houdini', 'zbrush', 'substance', 'geometry nodes', 'pbr', 'retopology', 'uv', 'render', '3d', 'cad'] },
  { domain: 'graphic-design', keywords: ['logo', 'brand', 'poster', 'editorial', 'packaging', 'illustration', 'icon', 'visual identity', 'grafik', 'marka'] },
  { domain: 'engineering', keywords: ['mechanical', 'electrical', 'electronics', 'embedded', 'robotics', 'pcb', 'kicad', 'firmware', 'stm32', 'control system', 'signal processing', 'mühendislik'] },
  { domain: 'research-productivity', keywords: ['research', 'docs', 'documentation', 'summary', 'paper', 'arxiv', 'ocr', 'data analysis', 'automation', 'araştırma', 'dokümantasyon'] },
  { domain: 'security-re', keywords: ['security', 'threat', 'sast', 'reverse', 'binary', 'ghidra', 'ida', 'malware', 'electron', 'audit', 'vulnerability', 'güvenlik'] },
];

export function classifyTask(taskText) {
  const normalized = String(taskText || '').toLowerCase();
  const scores = [];

  for (const entry of DOMAIN_PATTERNS) {
    const matched = entry.keywords.filter((kw) => normalized.includes(kw));
    if (matched.length > 0) {
      scores.push({ domain: entry.domain, score: matched.length, matchedKeywords: matched });
    }
  }

  scores.sort((a, b) => b.score - a.score);
  const primaryDomain = scores[0]?.domain || 'software-engineering';
  return {
    primaryDomain,
    domains: scores.length ? scores : [{ domain: 'software-engineering', score: 0, matchedKeywords: [] }],
  };
}
