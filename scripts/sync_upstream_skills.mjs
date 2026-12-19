import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readJsonSafe, writeJsonAtomic } from '../core/config_manager.mjs';
import { copyRecursive } from '../core/backup_manager.mjs';
import { scanDirectory } from '../core/security_engine/scanner.mjs';
import { parseSkillFrontmatter } from '../adapters/agents/shared/helpers.mjs';
import { getCacheDir, ensureOrbitDirs } from '../core/paths.mjs';

const CATALOG_PATH = path.resolve('marketplace/repositories/catalog.json');
const SKILLS_OUT_DIR = path.resolve('marketplace/skills');
const COLLECTIONS_PATH = path.resolve('marketplace/collections/catalog.json');
const REPORT_PATH = path.resolve('marketplace/skills/_sync_report.json');
const ALL_AGENTS = ['antigravity', 'opencode', 'kimi', 'claude', 'codex', 'gemini-cli', 'cursor', 'windsurf', 'cline', 'roo-code'];

// Skip giant non-skill app monorepos that are pure web apps/frameworks/OCR engines
const SKIP_CLONE_IDS = new Set([
  'searxng/searxng',
  'paddlepaddle/paddleocr',
  'archivebox/archivebox',
  'dgtlmoon/changedetection.io',
  'changedetection/changedetection.io',
  'shadcn-ui/ui',
]);

const CATEGORY_RULES = [
  { category: 'security-re', keywords: ['security', 'reverse', 'binary', 'ghidra', 'ida', 'malware', 'vulnerability', 'threat', 'audit', 'owasp', 'xss', 'csrf', 'sast', 'pentest', 'auth', 'exploit', 'decompile', 'apk', 'firmware', 'rea-'] },
  { category: 'game-development', keywords: ['unity', 'unreal', 'godot', 'gamedev', 'game-', 'shader', 'gameplay', 'physics', 'pathfinding', 'multiplayer', 'sprite', 'tilemap', 'hlsl', 'glsl'] },
  { category: '3d-design', keywords: ['blender', '3d', 'maya', 'houdini', 'zbrush', 'substance', 'geometry-node', 'pbr', 'retopology', 'gltf', 'mesh', 'raytrac', 'cad', 'openscad'] },
  { category: 'graphic-design', keywords: ['brand', 'logo', 'poster', 'canvas-design', 'algorithmic-art', 'theme-factory', 'slack-gif', 'illustration', 'typography', 'icon', 'packaging', 'editorial', 'visual-identity', 'color-palette', 'figma', 'slide', 'pptx', 'deck', 'presentation'] },
  { category: 'web-design', keywords: ['ui', 'ux', 'frontend', 'web-design', 'css', 'tailwind', 'html', 'react', 'next', 'vue', 'svelte', 'astro', 'landing', 'animation', 'motion', 'transition', 'accessibility', 'a11y', 'responsive', 'layout', 'design-system', 'component', 'hallmark', 'taste', 'anti-slop', 'stitch', 'interface', 'make-interfaces', 'webapp', 'browser', 'playwright', 'web-artifact', 'storybook', 'ember', 'framer', 'shadcn'] },
  { category: 'engineering', keywords: ['embedded', 'robotics', 'pcb', 'kicad', 'firmware', 'stm32', 'electronics', 'mechanical', 'electrical', 'control-system', 'signal-processing', 'fpga', 'arduino', 'hardware'] },
  { category: 'devops-cloud', keywords: ['docker', 'kubernetes', 'k8s', 'terraform', 'aws', 'azure', 'gcp', 'cloud', 'deploy', 'vercel', 'ci-cd', 'ci/cd', 'github-action', 'observability', 'prometheus', 'grafana', 'sentry', 'linux', 'infra', 'devops', 'release', 'helm', 'ansible', 'nginx'] },
  { category: 'data-ai', keywords: ['llm', 'mcp-builder', 'claude-api', 'openai', 'gemini', 'agent', 'prompt', 'rag', 'embedding', 'ml', 'machine-learning', 'pytorch', 'pandas', 'dbt', 'sql', 'postgres', 'sqlite', 'redis', 'mongodb', 'analytics', 'data-', 'etl', 'eval', 'xlsx', 'spreadsheet', 'excel', 'csv', 'notebook'] },
  { category: 'research-productivity', keywords: ['research', 'doc', 'docx', 'pdf', 'writing', 'writer', 'markdown', 'notion', 'slack', 'email', 'office', 'comms', 'meeting', 'plan', 'roadmap', 'product', 'prd', 'spec', 'summarize', 'knowledge', 'archive', 'search', 'scrape', 'crawl', 'seo', 'copy', 'marketing', 'sales', 'business', 'finance', 'legal', 'hr', 'hiring', 'jira', 'linear', 'academy', 'guide', 'changelog'] },
  { category: 'software-engineering', keywords: ['code', 'debug', 'refactor', 'test', 'tdd', 'review', 'architect', 'solid', 'clean', 'pattern', 'api', 'rest', 'graphql', 'backend', 'microservice', 'git', 'branch', 'pr', 'commit', 'perf', 'optim', 'memory', 'concurren', 'typescript', 'javascript', 'python', 'rust', 'go', 'java', 'csharp', 'cpp', 'cli', 'sdk', 'bug', 'lint', 'type', 'graphify', 'skill-creator', 'ci-tests', 'tool-design', 'artifact-format'] },
];

function classifySkill({ id, name, description, repoCategory, relPath }) {
  const haystack = `${id} ${name} ${description} ${relPath}`.toLowerCase();
  let best = { category: null, score: 0 };
  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (haystack.includes(kw)) {
        // Weight ID/name matches higher
        const inId = `${id} ${name}`.toLowerCase().includes(kw);
        score += inId ? 3 : 1;
      }
    }
    if (score > best.score) {
      best = { category: rule.category, score };
    }
  }
  if (best.category && best.score >= 2) return best.category;
  if (repoCategory && repoCategory !== 'mcp-ecosystem') return repoCategory;
  return best.category || 'general';
}

function slugify(raw) {
  return String(raw || 'skill')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'skill';
}

function extractDescriptionFromBody(markdown) {
  const stripped = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  const lines = stripped.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('```') && !l.startsWith('|'));
  return (lines[0] || '').slice(0, 280);
}

function findAllSkillDirs(rootDir) {
  const found = [];
  const skipDirs = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '__pycache__', '.venv', 'target', 'vendor']);

  const walk = (dir, depth = 0) => {
    if (depth > 7) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }

    const skillFile = entries.find((e) => e.isFile() && e.name.toUpperCase() === 'SKILL.MD');
    if (skillFile) {
      const rel = path.relative(rootDir, dir).replace(/\\/g, '/');
      // Avoid picking up bogus test fixtures inside unit-test folders
      if (!/(^|\/)(test-fixtures|__fixtures__|mocks?)(\/|$)/i.test(rel)) {
        found.push({ dir, skillMdName: skillFile.name, relPath: rel || '.' });
      }
      // Continue only if we're at root (some repos have root SKILL.md AND sub-skills)
      if (dir !== rootDir) return;
    }

    for (const entry of entries) {
      if (entry.isDirectory() && !skipDirs.has(entry.name)) {
        walk(path.join(dir, entry.name), depth + 1);
      }
    }
  };

  walk(rootDir);
  return found;
}

function getFileSha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function cloneShallow(url, targetDir) {
  if (fs.existsSync(path.join(targetDir, '.git'))) {
    // Already cloned — just read HEAD
    const rev = spawnSync('git', ['-C', targetDir, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
    return { ok: true, commit: rev.status === 0 ? rev.stdout.trim() : '', reused: true };
  }
  fs.mkdirSync(path.dirname(targetDir), { recursive: true });
  if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
  const res = spawnSync('git', ['clone', '--depth', '1', '--single-branch', `${url}.git`, targetDir], {
    encoding: 'utf8',
    timeout: 90000,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || res.stdout || 'clone failed').trim().slice(0, 240) };
  }
  const rev = spawnSync('git', ['-C', targetDir, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
  return { ok: true, commit: rev.status === 0 ? rev.stdout.trim() : '', reused: false };
}

function main() {
  ensureOrbitDirs();
  const cloneBase = path.join(getCacheDir(), 'upstream-clones');
  const catalog = readJsonSafe(CATALOG_PATH, []);

  // Step 1: Wipe previous invented skills in marketplace/skills/
  if (fs.existsSync(SKILLS_OUT_DIR)) {
    for (const entry of fs.readdirSync(SKILLS_OUT_DIR, { withFileTypes: true })) {
      fs.rmSync(path.join(SKILLS_OUT_DIR, entry.name), { recursive: true, force: true });
    }
  } else {
    fs.mkdirSync(SKILLS_OUT_DIR, { recursive: true });
  }

  const targetRepos = catalog.filter((r) => {
    const id = String(r.id || '').toLowerCase();
    if (SKIP_CLONE_IDS.has(id)) return false;
    if (r.maintenanceStatus === 'not-found' || r.maintenanceStatus === 'organization') return false;
    if (['skill-repo', 'rules-repo', 'mcp-and-skills'].includes(r.repoType)) return true;
    if (['tool', 'mcp-server'].includes(r.repoType) && [
      'github/spec-kit', 'graphify-labs/graphify', 'tirth8205/code-review-graph',
      'millionco/react-doctor', 'withastro/flue', 'iofficeai/officecli',
      'panniantong/agent-reach', 'ahujasid/blender-mcp', 'coplaydev/unity-mcp',
      'coding-solo/godot-mcp', 'chongdashu/unreal-mcp', 'isuzu-shiranui/unitymcp',
      'deusdata/codebase-memory-mcp',
    ].includes(id)) return true;
    return false;
  });

  console.log(`Cloning/scanning ${targetRepos.length} upstream repositories...`);

  const seenContentHashes = new Map(); // sha256 -> canonical skill id
  const usedIds = new Set();
  const importedSkills = [];
  const duplicatesSkipped = [];
  const repoReports = [];
  const categoryCounts = {};

  for (const repo of targetRepos) {
    const id = String(repo.id).toLowerCase();
    let repoDir;
    let commit = repo.sourceCommit || '';
    let cloneStatus = 'ok';
    let cloneError = null;

    if (id === 'morluto/rea' && fs.existsSync(path.resolve('rea-main/.agents/skills'))) {
      repoDir = path.resolve('rea-main');
      cloneStatus = 'local-workspace';
    } else {
      const safeFolder = `${repo.owner}__${repo.name}`.replace(/[^a-zA-Z0-9._-]/g, '_');
      repoDir = path.join(cloneBase, safeFolder);
      const cloneRes = cloneShallow(repo.url, repoDir);
      if (!cloneRes.ok) {
        cloneStatus = 'clone-failed';
        cloneError = cloneRes.error;
        console.log(`[FAIL] ${repo.id}: ${cloneRes.error}`);
        repoReports.push({ id: repo.id, url: repo.url, status: cloneStatus, error: cloneError, skillsFound: 0, skillsImported: 0 });
        continue;
      }
      commit = cloneRes.commit || commit;
    }

    const licenseFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE']
      .map((f) => path.join(repoDir, f))
      .find((p) => fs.existsSync(p) && fs.statSync(p).isFile());

    const skillDirs = findAllSkillDirs(repoDir);
    const repoSkillNames = [];
    let importedFromRepo = 0;

    for (const sDir of skillDirs) {
      const skillMdPath = path.join(sDir.dir, sDir.skillMdName);
      const rawContent = fs.readFileSync(skillMdPath, 'utf8');
      if (rawContent.trim().length < 20) continue;

      const contentHash = getFileSha256(skillMdPath);
      if (seenContentHashes.has(contentHash)) {
        duplicatesSkipped.push({
          repo: repo.id,
          relPath: sDir.relPath,
          duplicateOf: seenContentHashes.get(contentHash),
          sha256: contentHash.slice(0, 12),
        });
        continue;
      }

      const fm = parseSkillFrontmatter(rawContent);
      const fallbackName = sDir.relPath === '.' ? repo.name : path.basename(sDir.dir);
      const rawName = (fm.name || fallbackName).trim();
      let skillId = slugify(rawName);
      if (usedIds.has(skillId)) {
        skillId = slugify(`${repo.owner}--${rawName}`);
      }
      let suffix = 2;
      while (usedIds.has(skillId)) {
        skillId = slugify(`${repo.owner}--${rawName}-${suffix++}`);
      }

      const description = (fm.description || extractDescriptionFromBody(rawContent) || `Upstream skill from ${repo.id}`).replace(/\s+/g, ' ').trim();
      const category = classifySkill({ id: skillId, name: rawName, description, repoCategory: repo.category, relPath: sDir.relPath });
      const destDir = path.join(SKILLS_OUT_DIR, skillId);

      // Copy entire original skill directory unmodified (excluding .git and node_modules)
      fs.mkdirSync(destDir, { recursive: true });
      const copyFiltered = (src, dst) => {
        fs.mkdirSync(dst, { recursive: true });
        for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
          if (entry.name === '.git' || entry.name === 'node_modules') continue;
          const sp = path.join(src, entry.name);
          const dp = path.join(dst, entry.name);
          if (entry.isSymbolicLink()) continue; // never copy external symlinks
          if (entry.isDirectory()) {
            // Avoid copying sibling sub-skills when a root SKILL.md exists
            if (src === repoDir && sDir.dir === repoDir && ['skills', '.agents', '.claude', '.opencode', 'plugins', 'node_modules', '.git'].includes(entry.name)) continue;
            copyFiltered(sp, dp);
          } else if (entry.isFile()) {
            fs.copyFileSync(sp, dp);
          }
        }
      };
      copyFiltered(sDir.dir, destDir);

      // Ensure uppercase SKILL.md filename exists for universal compatibility
      if (sDir.skillMdName !== 'SKILL.md' && fs.existsSync(path.join(destDir, sDir.skillMdName))) {
        fs.renameSync(path.join(destDir, sDir.skillMdName), path.join(destDir, 'SKILL.md'));
      }

      // Copy upstream LICENSE into package if absent
      if (licenseFile && !fs.existsSync(path.join(destDir, 'LICENSE'))) {
        fs.copyFileSync(licenseFile, path.join(destDir, 'LICENSE'));
      }

      // Read-only security scan (never executes scripts!)
      const sec = scanDirectory(destDir, { entityType: 'upstream-skill', entityId: skillId, persist: false });

      const manifest = {
        id: skillId,
        name: rawName,
        version: (fm.version && /^\d+\.\d+\.\d+/.test(fm.version)) ? fm.version : '1.0.0',
        description,
        category,
        subcategory: repo.category,
        skill_type: 'upstream',
        source_repository: repo.url,
        source_path: sDir.relPath,
        source_commit: commit,
        license: repo.license || 'UNKNOWN',
        author: repo.owner,
        tags: Array.from(new Set([category, repo.owner.toLowerCase(), repo.name.toLowerCase(), 'upstream'])),
        compatible_agents: ALL_AGENTS,
        required_dependencies: [],
        required_permissions: ['read-workspace'],
        installation_targets: ['global', 'workspace'],
        verification_tests: ['upstream-copy-exact', 'manifest-valid'],
        evaluation_status: sec.passed ? 'reviewed' : 'experimental',
        security_risk: sec.riskLevel,
        security_findings_count: sec.findings.length,
        content_sha256: contentHash,
      };

      writeJsonAtomic(path.join(destDir, 'manifest.json'), manifest);

      usedIds.add(skillId);
      seenContentHashes.set(contentHash, skillId);
      repoSkillNames.push(skillId);
      importedFromRepo += 1;
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
      importedSkills.push({
        id: skillId,
        name: rawName,
        category,
        repo: repo.id,
        sourcePath: sDir.relPath,
        license: manifest.license,
        securityRisk: sec.riskLevel,
        securityFindings: sec.findings.length,
      });
    }

    // Update catalog entry with real counts
    repo.skillCount = skillDirs.length;
    repo.skillNames = repoSkillNames;
    repo.sourceCommit = commit || repo.sourceCommit;
    repo.securityStatus = importedFromRepo > 0 ? 'scanned' : (repo.securityStatus || 'unscanned');

    console.log(`[OK]   ${repo.id.padEnd(42)} found=${String(skillDirs.length).padStart(3)} imported=${String(importedFromRepo).padStart(3)} commit=${(commit || '-').slice(0, 8)}`);
    repoReports.push({
      id: repo.id,
      url: repo.url,
      status: cloneStatus,
      commit,
      license: repo.license || 'UNKNOWN',
      skillsFound: skillDirs.length,
      skillsImported: importedFromRepo,
    });
  }

  writeJsonAtomic(CATALOG_PATH, catalog);

  // Build REAL collections strictly from actually downloaded skills
  const byCat = (cat) => importedSkills.filter((s) => s.category === cat).map((s) => s.id);
  const pick = (ids, max = 16) => ids.slice(0, max);

  const rawCollections = [
    { id: 'web-designer', name: 'Web & UI/UX Designer', description: 'Real upstream UI/UX, design direction, interface polish, and anti-slop skills.', category: 'web-design', skillIds: pick(byCat('web-design'), 20), recommendedMcpIds: ['playwright', 'chrome-devtools', 'figma', 'shadcn-mcp'], targetRoles: ['Web Designer', 'UI/UX Designer'] },
    { id: 'software-engineer', name: 'Software Engineering', description: 'Real upstream architecture, review, refactoring, testing, and debugging skills.', category: 'software-engineering', skillIds: pick(byCat('software-engineering'), 20), recommendedMcpIds: ['git', 'github', 'context7', 'codebase-memory-mcp'], targetRoles: ['Software Engineer'] },
    { id: 'graphic-brand-designer', name: 'Graphic & Brand Design', description: 'Real upstream brand guidelines, canvas design, visual identity, and presentation skills.', category: 'graphic-design', skillIds: pick(byCat('graphic-design'), 16), recommendedMcpIds: ['figma'], targetRoles: ['Brand Designer', 'Graphic Designer'] },
    { id: 'security-re', name: 'Security & Reverse Engineering', description: 'Real upstream security audit and reverse engineering skills (incl. REA).', category: 'security-re', skillIds: pick(byCat('security-re'), 16), recommendedMcpIds: ['rea-mcp', 'semgrep', 'git'], targetRoles: ['Security Engineer', 'Reverse Engineer'] },
    { id: 'research-productivity', name: 'Research & Productivity', description: 'Real upstream document, PDF, DOCX, writing, planning, and research skills.', category: 'research-productivity', skillIds: pick(byCat('research-productivity'), 20), recommendedMcpIds: ['fetch', 'context7', 'brave-search', 'arxiv'], targetRoles: ['Researcher', 'Product Manager'] },
    { id: 'data-ai', name: 'Data, SQL & AI Engineering', description: 'Real upstream LLM, MCP builder, spreadsheet, data, and AI workflow skills.', category: 'data-ai', skillIds: pick(byCat('data-ai'), 20), recommendedMcpIds: ['sqlite', 'postgres', 'duckdb', 'huggingface'], targetRoles: ['Data / AI Engineer'] },
    { id: 'devops-cloud', name: 'DevOps & Cloud', description: 'Real upstream deployment, CI/CD, Docker, and cloud infrastructure skills.', category: 'devops-cloud', skillIds: pick(byCat('devops-cloud'), 16), recommendedMcpIds: ['vercel', 'cloudflare-docs', 'docker-hub', 'terraform'], targetRoles: ['DevOps Engineer'] },
    { id: 'game-development', name: 'Game Development', description: 'Real upstream game development skills discovered across cataloged repositories.', category: 'game-development', skillIds: pick(byCat('game-development'), 16), recommendedMcpIds: ['unity-mcp', 'godot-mcp', 'unreal-mcp'], targetRoles: ['Game Developer'] },
    { id: '3d-design', name: '3D Design & Blender', description: 'Real upstream 3D and Blender skills discovered across cataloged repositories.', category: '3d-design', skillIds: pick(byCat('3d-design'), 16), recommendedMcpIds: ['blender-mcp'], targetRoles: ['3D Artist'] },
  ];

  // Only keep collections that actually have real downloaded skills!
  const validCollections = rawCollections.filter((c) => c.skillIds.length > 0);
  writeJsonAtomic(COLLECTIONS_PATH, validCollections);

  const summary = {
    syncedAt: new Date().toISOString(),
    reposScanned: targetRepos.length,
    reposSucceeded: repoReports.filter((r) => r.status === 'ok' || r.status === 'local-workspace').length,
    reposFailed: repoReports.filter((r) => r.status === 'clone-failed').length,
    totalImportedSkills: importedSkills.length,
    duplicatesSkipped: duplicatesSkipped.length,
    flaggedSkills: importedSkills.filter((s) => s.securityRisk === 'high' || s.securityRisk === 'critical').length,
    categoryCounts,
    repoReports,
    duplicatesSample: duplicatesSkipped.slice(0, 30),
  };
  writeJsonAtomic(REPORT_PATH, summary);

  console.log('\n=== UPSTREAM SYNC COMPLETE ===');
  console.log(`Repos scanned: ${summary.reposScanned} (ok=${summary.reposSucceeded}, failed=${summary.reposFailed})`);
  console.log(`Total UNIQUE upstream skills imported: ${summary.totalImportedSkills}`);
  console.log(`Exact duplicate SKILL.md skipped: ${summary.duplicatesSkipped}`);
  console.log(`Security-flagged (high/critical): ${summary.flaggedSkills}`);
  console.log('Categories:', categoryCounts);
  console.log(`Collections built (non-empty): ${validCollections.length}`);
}

main();
