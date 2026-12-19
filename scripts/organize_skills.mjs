import fs from 'node:fs';
import path from 'node:path';
import { readJsonSafe, writeJsonAtomic } from '../core/config_manager.mjs';

const SKILLS_ROOT = path.resolve('marketplace/skills');
const COLLECTIONS_PATH = path.resolve('marketplace/collections/catalog.json');
const INDEX_PATH = path.resolve('marketplace/skills/_index.json');
const README_PATH = path.resolve('marketplace/skills/README.md');

const CATEGORY_ORDER = [
  'web-design',
  'windows-kernel',
  'security-re',
  'software-engineering',
  'qa-testing',
  'devops-cloud',
  'data-ai-ml',
  'game-development',
  '3d-design',
  'graphic-brand-design',
  'mobile-development',
  'product-strategy',
  'marketing-growth',
  'business-legal-compliance',
  'docs-writing-office',
];

const CATEGORY_LABELS = {
  'web-design': 'Web Design & Frontend',
  'windows-kernel': 'Windows Kernel, Drivers & Internals',
  'security-re': 'Security & Reverse Engineering',
  'software-engineering': 'Software Engineering',
  'qa-testing': 'QA & Testing',
  'devops-cloud': 'DevOps & Cloud',
  'data-ai-ml': 'Data, AI & ML',
  'game-development': 'Game Development',
  '3d-design': '3D Design & Modeling',
  'graphic-brand-design': 'Graphic, Brand & Slides',
  'mobile-development': 'Mobile Development',
  'product-strategy': 'Product, Project & Strategy',
  'marketing-growth': 'Marketing, Sales & Growth',
  'business-legal-compliance': 'Business, Legal, Finance & Compliance',
  'docs-writing-office': 'Docs, Office, Research & Productivity',
};

function detectCategoryAndSub(manifest) {
  const repo = String(manifest.source_repository || '').replace('https://github.com/', '').toLowerCase();
  const srcPath = String(manifest.source_path || '').toLowerCase();
  const id = String(manifest.id || '').toLowerCase();
  const name = String(manifest.name || '').toLowerCase();
  const desc = String(manifest.description || '').toLowerCase();
  const seg0 = srcPath.split('/')[0] || '';
  const seg1 = srcPath.split('/')[1] || '';
  const text = `${id} ${name}`;

  // 1. Exact upstream repo / path rules (highest accuracy)
  if (/(windows-kernel|kernel-driver|kmdf|wdm|wdk|umdf|minifilter|windbg|patchguard|kpp\b|dse\b|driver-sign|hvci|eprocess|ethread|mmvad|piddb|mmunloaded|irql|ioctl|win-dev|ntoskrnl|ntdll|windows-internals|windows-revers|windows-driver)/.test(`${id} ${name} ${srcPath}`)) {
    return { category: 'windows-kernel', subcategory: repo.split('/')[1] || 'kernel-internals' };
  }
  if (repo === 'gmh5225/awesome-game-security' || repo === 'microsoft/win-dev-skills') {
    if (/(windows-kernel|driver|kernel|kmdf|wdm|windbg|patchguard|dse|hvci)/.test(`${id} ${name} ${desc}`)) {
      return { category: 'windows-kernel', subcategory: repo.split('/')[1] };
    }
    return { category: 'windows-kernel', subcategory: repo.split('/')[1] };
  }
  if (repo === 'morluto/rea' || repo === 'zhaoxuya520/reverse-skill' || repo === '2233admin/reverse-skill-evolver' || repo === 'mrphrazer/agentic-malware-analysis' || repo === 'masriyan/claude-code-cybersecurity-skill') {
    return { category: 'security-re', subcategory: repo.split('/')[1] || 'reverse-engineering' };
  }
  if (repo === 'freshtechbro/claudedesignskills' || repo === 'nexu-io/open-design') {
    return { category: 'web-design', subcategory: repo.split('/')[1] };
  }
  if (repo === 'coplaydev/unity-mcp' || repo === 'isuzu-shiranui/unitymcp') {
    return { category: 'game-development', subcategory: 'unity' };
  }
  if (repo === 'nextlevelbuilder/ui-ux-pro-max-skill' || repo === 'emilkowalski/skills' || repo === 'google-labs-code/stitch-skills' || repo === 'jakubkrehel/make-interfaces-feel-better' || repo === 'nutlope/hallmark' || repo === 'miqdadbadjuber/anti-slop' || repo === 'marvkr/better-design' || repo === 'leonxlnx/taste-skill' || repo === 'vercel-labs/agent-skills') {
    if (text.includes('react-native') || text.includes('mobile') || text.includes('ios')) {
      return { category: 'mobile-development', subcategory: 'react-native' };
    }
    if (text.includes('deploy-to-vercel')) {
      return { category: 'devops-cloud', subcategory: 'deployment' };
    }
    if (text.includes('writing-guidelines')) {
      return { category: 'docs-writing-office', subcategory: 'writing' };
    }
    if (text.includes('brand') || text.includes('logo') || text.includes('banner')) {
      return { category: 'graphic-brand-design', subcategory: 'brand-identity' };
    }
    return { category: 'web-design', subcategory: repo.split('/')[1] };
  }
  if (repo === 'millionco/react-doctor') {
    if (text.includes('security')) return { category: 'security-re', subcategory: 'react-security' };
    if (text.includes('perf') || text.includes('render') || text.includes('bundle')) return { category: 'web-design', subcategory: 'react-performance' };
    return { category: 'web-design', subcategory: 'react-diagnostics' };
  }
  if (repo === 'ciembor/agent-rules-books') {
    return { category: 'software-engineering', subcategory: 'engineering-books' };
  }
  if (repo === 'tirth8205/code-review-graph') {
    if (text.includes('security')) return { category: 'security-re', subcategory: 'code-audit' };
    if (text.includes('test')) return { category: 'qa-testing', subcategory: 'test-analysis' };
    return { category: 'software-engineering', subcategory: 'code-review' };
  }
  if (repo === 'graphify-labs/graphify') {
    return { category: 'software-engineering', subcategory: 'code-graph' };
  }
  if (repo === 'iofficeai/officecli') {
    if (text.includes('3d')) return { category: '3d-design', subcategory: '3d-presentations' };
    if (text.includes('ppt') || text.includes('slide') || text.includes('deck')) return { category: 'graphic-brand-design', subcategory: 'presentations' };
    if (text.includes('xlsx') || text.includes('excel') || text.includes('sheet')) return { category: 'data-ai-ml', subcategory: 'spreadsheets' };
    return { category: 'docs-writing-office', subcategory: 'office-cli' };
  }
  if (repo === 'panniantong/agent-reach') {
    return { category: 'docs-writing-office', subcategory: 'research' };
  }

  // anthropics/skills
  if (repo === 'anthropics/skills') {
    if (['frontend-design', 'web-artifacts-builder'].includes(id)) return { category: 'web-design', subcategory: 'frontend' };
    if (['webapp-testing'].includes(id)) return { category: 'qa-testing', subcategory: 'e2e-browser' };
    if (['algorithmic-art', 'brand-guidelines', 'canvas-design', 'theme-factory', 'slack-gif-creator', 'pptx'].includes(id)) return { category: 'graphic-brand-design', subcategory: 'visual-design' };
    if (['claude-api', 'mcp-builder', 'xlsx'].includes(id)) return { category: 'data-ai-ml', subcategory: 'ai-mcp-data' };
    if (['skill-creator'].includes(id)) return { category: 'software-engineering', subcategory: 'meta-skills' };
    return { category: 'docs-writing-office', subcategory: 'documents-comms' };
  }

  // borghei/Claude-Skills (exact upstream directory taxonomy!)
  if (repo === 'borghei/claude-skills') {
    if (seg0 === 'marketing') return { category: 'marketing-growth', subcategory: 'marketing' };
    if (seg0 === 'sales-success') return { category: 'marketing-growth', subcategory: 'sales' };
    if (seg0 === 'business-growth') return { category: 'marketing-growth', subcategory: 'growth' };
    if (seg0 === 'tools' && seg1 === 'linkedin') return { category: 'marketing-growth', subcategory: 'linkedin' };
    if (seg0 === 'project-management') return { category: 'product-strategy', subcategory: seg1 || 'project-management' };
    if (seg0 === 'product-team') {
      if (text.includes('apple-hig') || text.includes('ios')) return { category: 'mobile-development', subcategory: 'apple-hig' };
      if (text.includes('ux') || text.includes('ui') || text.includes('design')) return { category: 'web-design', subcategory: 'ux-design' };
      return { category: 'product-strategy', subcategory: 'product-team' };
    }
    if (seg0 === 'c-level-advisor') return { category: 'product-strategy', subcategory: 'executive-advisory' };
    if (seg0 === 'legal') return { category: 'business-legal-compliance', subcategory: 'legal' };
    if (seg0 === 'ra-qm-team') return { category: 'business-legal-compliance', subcategory: seg1 || 'compliance-qa' };
    if (seg0 === 'finance') return { category: 'business-legal-compliance', subcategory: 'finance' };
    if (seg0 === 'hr-operations') return { category: 'business-legal-compliance', subcategory: 'hr' };
    if (seg0 === 'business-operations') return { category: 'business-legal-compliance', subcategory: 'operations' };
    if (seg0 === 'vertical-advisors') return { category: 'business-legal-compliance', subcategory: 'vertical-advisors' };
    if (seg0 === 'data-analytics') return { category: 'data-ai-ml', subcategory: 'analytics' };
    if (seg0 === 'personal-productivity') return { category: 'docs-writing-office', subcategory: 'productivity' };
    if (seg0 === 'documents' || seg0 === 'markdown-html') return { category: 'docs-writing-office', subcategory: seg0 };
    if (seg0 === 'research' || seg0 === 'research-ops') return { category: 'docs-writing-office', subcategory: 'research' };
    if (seg0 === 'workflow') return { category: 'software-engineering', subcategory: 'workflow' };
    if (seg0 === 'engineering') {
      if (/(security|secret|threat|owasp|pentest|auth|sast|compliance|zero-trust|vuln|incident|privacy)/.test(text)) return { category: 'security-re', subcategory: 'appsec' };
      if (/(agent|llm|rag|prompt|mcp|eval|embedding|ml|model|fine-tun|ai-)/.test(text)) return { category: 'data-ai-ml', subcategory: 'ai-agents' };
      if (/(ci-cd|docker|k8s|kubernetes|terraform|aws|azure|gcp|cloud|deploy|helm|infra|sre|monitor|observab|grafana|prometheus|release|slo)/.test(text)) return { category: 'devops-cloud', subcategory: 'infra-cicd' };
      if (/(test|qa|e2e|playwright|cypress|mutation|load-test|benchmark)/.test(text)) return { category: 'qa-testing', subcategory: 'testing' };
      if (/(a11y|accessib|css|ui|ux|frontend|react|tailwind|design-system|animation|responsive|storybook)/.test(text)) return { category: 'web-design', subcategory: 'frontend' };
      if (/(ios|android|mobile|swift|kotlin|flutter|react-native)/.test(text)) return { category: 'mobile-development', subcategory: 'mobile' };
      return { category: 'software-engineering', subcategory: 'engineering' };
    }
  }

  // garrytan/gstack
  if (repo === 'garrytan/gstack') {
    if (/(^ios-|ios-)/.test(id)) return { category: 'mobile-development', subcategory: 'ios' };
    if (/design|css|landing/.test(id)) return { category: 'web-design', subcategory: 'design-review' };
    if (/qa|browse|test|eval|canary|verify|benchmark/.test(id)) return { category: 'qa-testing', subcategory: 'browser-qa' };
    if (/security|guard|freeze|unfreeze|careful/.test(id)) return { category: 'security-re', subcategory: 'safety-guards' };
    if (/deploy|ship|release|port|ubicloud|supabase|setup-deploy/.test(id)) return { category: 'devops-cloud', subcategory: 'shipping' };
    if (/doc|pdf|changelog|retro|digest/.test(id)) return { category: 'docs-writing-office', subcategory: 'docs-release' };
    if (/ceo|plan-|office-hours|spec|ethos/.test(id)) return { category: 'product-strategy', subcategory: 'planning' };
    return { category: 'software-engineering', subcategory: 'gstack' };
  }

  // Keyword fallback across remaining engineering repos (mattpocock, addyosmani, 100x, conorbronsdon, spec-kit, flue)
  if (/(unity|unreal|godot|shader|gameplay)/.test(text)) return { category: 'game-development', subcategory: 'general' };
  if (/(blender|3d|geometry-node|cad|retopology)/.test(text)) return { category: '3d-design', subcategory: 'modeling' };
  if (/(ios|android|swift|flutter|react-native)/.test(text)) return { category: 'mobile-development', subcategory: 'mobile' };
  if (/(security|secret|owasp|threat|vuln|audit-sec|auth|pentest|reverse)/.test(text)) return { category: 'security-re', subcategory: 'security' };
  if (/(a11y|accessib|frontend|css|tailwind|react|ui-|ux-|responsive|animation|motion|design-system|component|layout|web-)/.test(text)) return { category: 'web-design', subcategory: 'frontend' };
  if (/(logo|brand|poster|slide|ppt|deck|illustration|typography)/.test(text)) return { category: 'graphic-brand-design', subcategory: 'design' };
  if (/(qa|playwright|cypress|e2e|test|tdd|mutation|browser)/.test(text)) return { category: 'qa-testing', subcategory: 'testing' };
  if (/(ci-cd|cicd|docker|k8s|kubernetes|terraform|deploy|release|cloud|vercel|infra|ship|monitor|observab)/.test(text)) return { category: 'devops-cloud', subcategory: 'devops' };
  if (/(agent|llm|mcp|prompt|rag|sql|postgres|sqlite|data|analytics|ml|eval)/.test(text)) return { category: 'data-ai-ml', subcategory: 'ai-data' };
  if (/(prd|roadmap|strategy|plan|spec|priorit|discovery|stakeholder|product|ceo|cto|sprint|scrum|agile)/.test(text)) return { category: 'product-strategy', subcategory: 'strategy' };
  if (/(seo|marketing|sales|growth|copy|content|linkedin|email|ads|funnel)/.test(text)) return { category: 'marketing-growth', subcategory: 'growth' };
  if (/(doc|writing|write|pdf|office|summary|summarize|research|notes|obsidian|meeting|comms|memo)/.test(text)) return { category: 'docs-writing-office', subcategory: 'docs-productivity' };
  if (/(\bgame\b)/.test(desc)) return { category: 'game-development', subcategory: 'general' };

  return { category: 'software-engineering', subcategory: repo.split('/')[1] || 'general' };
}

function collectExistingSkillDirs(root) {
  const dirs = [];
  const entries = fs.readdirSync(root, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
    const p = path.join(root, entry.name);
    if (fs.existsSync(path.join(p, 'manifest.json')) && fs.existsSync(path.join(p, 'SKILL.md'))) {
      dirs.push(p);
    } else {
      // Nested category dir
      for (const sub of fs.readdirSync(p, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        const sp = path.join(p, sub.name);
        if (fs.existsSync(path.join(sp, 'manifest.json')) && fs.existsSync(path.join(sp, 'SKILL.md'))) {
          dirs.push(sp);
        }
      }
    }
  }
  return dirs;
}

function main() {
  const existingDirs = collectExistingSkillDirs(SKILLS_ROOT);
  console.log(`Found ${existingDirs.length} real skill packages to categorize and organize...`);

  // Ensure staging move works cleanly even if a skill ID equals a category name
  const stagingDir = path.join(SKILLS_ROOT, '_staging_move');
  if (fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true });
  fs.mkdirSync(stagingDir, { recursive: true });

  const records = [];
  const moves = [];

  for (const dir of existingDirs) {
    const manifestPath = path.join(dir, 'manifest.json');
    const manifest = readJsonSafe(manifestPath, null);
    if (!manifest) continue;
    const { category, subcategory } = detectCategoryAndSub(manifest);
    const id = manifest.id || path.basename(dir);
    const stagedPath = path.join(stagingDir, id);
    fs.renameSync(dir, stagedPath);
    moves.push({ stagedPath, category, subcategory, id, manifest });
  }

  // Clean now-empty old category folders
  for (const entry of fs.readdirSync(SKILLS_ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '_staging_move') continue;
    const full = path.join(SKILLS_ROOT, entry.name);
    if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
  }

  const categoryCounts = {};
  const repoCounts = {};
  const byCategory = {};

  for (const item of moves) {
    const catDir = path.join(SKILLS_ROOT, item.category);
    fs.mkdirSync(catDir, { recursive: true });
    const finalDir = path.join(catDir, item.id);
    if (fs.existsSync(finalDir)) {
      fs.rmSync(finalDir, { recursive: true, force: true });
    }
    fs.renameSync(item.stagedPath, finalDir);

    item.manifest.category = item.category;
    item.manifest.subcategory = item.subcategory;
    item.manifest.tags = Array.from(new Set([item.category, item.subcategory, item.manifest.author?.toLowerCase(), 'upstream'].filter(Boolean)));
    writeJsonAtomic(path.join(finalDir, 'manifest.json'), item.manifest);

    categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
    const repoSlug = String(item.manifest.source_repository || '').replace('https://github.com/', '');
    repoCounts[repoSlug] = (repoCounts[repoSlug] || 0) + 1;

    const rec = {
      id: item.id,
      name: item.manifest.name,
      category: item.category,
      subcategory: item.subcategory,
      path: `${item.category}/${item.id}`,
      repo: repoSlug,
      sourcePath: item.manifest.source_path || '',
      license: item.manifest.license,
      securityRisk: item.manifest.security_risk || 'unscanned',
      securityFindingsCount: item.manifest.security_findings_count || 0,
      description: String(item.manifest.description || '').slice(0, 220),
    };
    records.push(rec);
    if (!byCategory[item.category]) byCategory[item.category] = [];
    byCategory[item.category].push(rec);
  }

  fs.rmSync(stagingDir, { recursive: true, force: true });

  records.sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));

  // Master index JSON
  const indexObj = {
    generatedAt: new Date().toISOString(),
    totalSkills: records.length,
    categories: CATEGORY_ORDER.filter((c) => categoryCounts[c] > 0).map((c) => ({
      id: c,
      label: CATEGORY_LABELS[c] || c,
      count: categoryCounts[c],
    })),
    repositories: Object.entries(repoCounts).sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, count })),
    skills: records,
  };
  writeJsonAtomic(INDEX_PATH, indexObj);

  // Human-readable README in marketplace/skills/
  const mdLines = [
    '# ORBIT Real Upstream Skills Catalog',
    '',
    `Total unique unmodified upstream skills: **${records.length}** across **${indexObj.categories.length}** categories and **${indexObj.repositories.length}** GitHub repositories.`,
    '',
    'Every skill folder preserves the exact upstream `SKILL.md`, supporting files, `LICENSE`, and pinned commit SHA-1 in its sidecar `manifest.json`.',
    '',
    '| Folder | Category | Skills |',
    '|---|---|---:|',
    ...indexObj.categories.map((c) => `| \`${c.id}/\` | ${c.label} | ${c.count} |`),
    '',
    '## Browse by Repository',
    '',
    '| Repository | Unique Skills |',
    '|---|---:|',
    ...indexObj.repositories.map((r) => `| \`${r.id}\` | ${r.count} |`),
    '',
  ];
  fs.writeFileSync(README_PATH, mdLines.join('\n'), 'utf8');

  // Rebuild real, high-signal collections using exact categorized skill IDs
  const pickIds = (cat, limit = 16, preferredFirst = []) => {
    const allIds = (byCategory[cat] || []).filter((s) => s.securityRisk !== 'critical').map((s) => s.id);
    const ordered = [];
    for (const p of preferredFirst) {
      if (allIds.includes(p) && !ordered.includes(p)) ordered.push(p);
    }
    for (const id of allIds) {
      if (!ordered.includes(id)) ordered.push(id);
    }
    return ordered.slice(0, limit);
  };

  const collections = [
    { id: 'web-designer', name: 'Web & UI/UX Designer', description: 'Top real upstream UI/UX, frontend design, polish, anti-slop, and Stitch skills.', category: 'web-design', skillIds: pickIds('web-design', 16, ['frontend-design', 'ui-ux-pro-max', 'make-interfaces-feel-better', 'hallmark', 'design-taste-frontend', 'web-design-guidelines', 'accessibility-engineering', 'a11y-audit']), recommendedMcpIds: ['playwright', 'chrome-devtools', 'figma', 'shadcn-mcp'], targetRoles: ['Web Designer', 'UI/UX Designer'] },
    { id: 'frontend-engineer', name: 'Frontend & React Engineer', description: 'Real React best practices, composition patterns, diagnostics, and performance skills.', category: 'web-design', skillIds: pickIds('web-design', 16, ['react-best-practices', 'composition-patterns', 'react-view-transitions', 'frontend-design', 'web-artifacts-builder', 'ui-styling']), recommendedMcpIds: ['playwright', 'chrome-devtools', 'context7', 'shadcn-mcp'], targetRoles: ['Frontend Engineer'] },
    { id: 'software-engineer', name: 'Software Engineering', description: 'Architecture, engineering rule books, code review, refactoring, and debugging skills.', category: 'software-engineering', skillIds: pickIds('software-engineering', 18, ['api-design-reviewer', 'a-philosophy-of-software-design', 'skill-creator']), recommendedMcpIds: ['git', 'github', 'context7', 'codebase-memory-mcp'], targetRoles: ['Software Engineer'] },
    { id: 'qa-testing', name: 'QA & Browser Testing', description: 'Real E2E browser QA, Playwright, API test suites, and test audit skills.', category: 'qa-testing', skillIds: pickIds('qa-testing', 16, ['webapp-testing', 'api-test-suite-builder']), recommendedMcpIds: ['playwright', 'chrome-devtools'], targetRoles: ['QA Engineer', 'SDET'] },
    { id: 'devops-cloud', name: 'DevOps & Cloud', description: 'Real CI/CD, deployment, Docker, cloud infra, and observability skills.', category: 'devops-cloud', skillIds: pickIds('devops-cloud', 16, ['deploy-to-vercel']), recommendedMcpIds: ['vercel', 'cloudflare-docs', 'docker-hub', 'terraform'], targetRoles: ['DevOps / SRE'] },
    { id: 'data-ai-ml', name: 'Data, AI & MCP Engineering', description: 'Real LLM, agent design, MCP builder, SQL, analytics, and spreadsheet skills.', category: 'data-ai-ml', skillIds: pickIds('data-ai-ml', 18, ['mcp-builder', 'agent-designer', 'agent-workflow-designer', 'analytics-engineer', 'xlsx']), recommendedMcpIds: ['sqlite', 'postgres', 'duckdb', 'huggingface'], targetRoles: ['AI Engineer', 'Data Engineer'] },
    { id: 'windows-kernel', name: 'Windows Kernel & Internals', description: 'Windows kernel drivers, KMDF/WDM, WinDbg, DSE, PatchGuard, and internals research skills.', category: 'windows-kernel', skillIds: pickIds('windows-kernel', 18, ['windows-kernel', 'wk-windows-kernel-programming']), recommendedMcpIds: ['rea-mcp', 'git'], targetRoles: ['Windows Systems Engineer', 'Kernel Researcher'] },
    { id: 'security-re', name: 'Security & Reverse Engineering', description: 'Real AppSec, Ghidra/IDA, malware analysis, threat audit, and REA reverse engineering skills.', category: 'security-re', skillIds: pickIds('security-re', 18, ['reverse-engineer-anything', 'ghidra-reverse', 'ai-security', 'rea-artifact-format', 'rea-analysis-optimization']), recommendedMcpIds: ['rea-mcp', 'semgrep', 'git'], targetRoles: ['Security Engineer', 'Reverse Engineer'] },
    { id: 'game-developer', name: 'Game Development (Unity)', description: 'Real upstream Unity MCP & game dev skills found across cataloged repos.', category: 'game-development', skillIds: pickIds('game-development', 16), recommendedMcpIds: ['unity-mcp', 'godot-mcp', 'unreal-mcp'], targetRoles: ['Game Developer'] },
    { id: '3d-design', name: '3D Design', description: 'Real upstream 3D presentation/asset skills found in cataloged repos.', category: '3d-design', skillIds: pickIds('3d-design', 12), recommendedMcpIds: ['blender-mcp'], targetRoles: ['3D Artist'] },
    { id: 'graphic-brand-design', name: 'Graphic, Brand & Slides', description: 'Real brand guidelines, canvas design, algorithmic art, themes, and presentation skills.', category: 'graphic-brand-design', skillIds: pickIds('graphic-brand-design', 16, ['brand-guidelines', 'canvas-design', 'algorithmic-art', 'theme-factory', 'pptx']), recommendedMcpIds: ['figma'], targetRoles: ['Brand Designer', 'Graphic Designer'] },
    { id: 'mobile-development', name: 'Mobile Development', description: 'Real iOS, Apple HIG, and React Native upstream skills.', category: 'mobile-development', skillIds: pickIds('mobile-development', 16, ['apple-hig-expert', 'react-native-skills']), recommendedMcpIds: ['context7', 'git'], targetRoles: ['Mobile Engineer'] },
    { id: 'product-strategy', name: 'Product, Project & Strategy', description: 'Real PRDs, discovery, agile, strategy frameworks, and executive advisory skills.', category: 'product-strategy', skillIds: pickIds('product-strategy', 18, ['ai-feature-prd', 'agile-product-owner', 'agile-coach']), recommendedMcpIds: ['linear', 'notion', 'atlassian'], targetRoles: ['Product Manager', 'Founder'] },
    { id: 'marketing-growth', name: 'Marketing, Sales & Growth', description: 'Real SEO, AEO, ads, copywriting, LinkedIn, sales, and growth skills.', category: 'marketing-growth', skillIds: pickIds('marketing-growth', 18, ['ai-seo', 'ad-creative', 'ab-test-setup']), recommendedMcpIds: ['brave-search', 'firecrawl', 'fetch'], targetRoles: ['Marketer', 'Growth Lead'] },
    { id: 'docs-writing-office', name: 'Docs, Office & Research', description: 'Real technical writing, DOCX, PDF, research, and productivity skills.', category: 'docs-writing-office', skillIds: pickIds('docs-writing-office', 18, ['doc-coauthoring', 'docx', 'pdf', 'internal-comms', 'writing-guidelines']), recommendedMcpIds: ['fetch', 'context7', 'arxiv', 'deepwiki'], targetRoles: ['Researcher', 'Technical Writer'] },
  ].filter((c) => c.skillIds.length > 0);

  writeJsonAtomic(COLLECTIONS_PATH, collections);

  console.log('\n=== PHYSICAL CATEGORIZATION COMPLETE ===');
  for (const c of indexObj.categories) {
    console.log(`  ${c.id.padEnd(28)} ${String(c.count).padStart(4)}  (${c.label})`);
  }
  console.log(`\nTotal: ${records.length} skills organized into ${indexObj.categories.length} category folders.`);
  console.log(`Collections rebuilt: ${collections.length}`);
}

main();
