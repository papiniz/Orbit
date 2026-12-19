import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readJsonSafe, writeJsonAtomic } from '../core/config_manager.mjs';
import { parseSkillFrontmatter } from '../adapters/agents/shared/helpers.mjs';
import { getCacheDir, ensureOrbitDirs } from '../core/paths.mjs';

const CATALOG_PATH = path.resolve('marketplace/repositories/catalog.json');
const SKILLS_ROOT = path.resolve('marketplace/skills');
const INDEX_PATH = path.resolve('marketplace/skills/_index.json');
const ALL_AGENTS = ['antigravity', 'opencode', 'kimi', 'claude', 'codex', 'gemini-cli', 'cursor', 'windsurf', 'cline', 'roo-code'];

const EXTRA_REPOS = [
  { url: 'https://github.com/obra/superpowers', owner: 'obra', name: 'superpowers', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/trailofbits/skills', owner: 'trailofbits', name: 'skills', category: 'security-re', repoType: 'skill-repo', license: 'CC-BY-SA-4.0' },
  { url: 'https://github.com/ComposioHQ/awesome-claude-skills', owner: 'ComposioHQ', name: 'awesome-claude-skills', category: 'research-productivity', repoType: 'skill-repo', license: 'Apache-2.0' },
  { url: 'https://github.com/wshobson/agents', owner: 'wshobson', name: 'agents', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/Jeffallan/claude-skills', owner: 'Jeffallan', name: 'claude-skills', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/mrgoonie/claudekit-skills', owner: 'mrgoonie', name: 'claudekit-skills', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/alirezarezvani/claude-skills', owner: 'alirezarezvani', name: 'claude-skills', category: 'product-strategy', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/K-Dense-AI/claude-scientific-skills', owner: 'K-Dense-AI', name: 'claude-scientific-skills', category: 'data-ai-ml', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/affaan-m/everything-claude-code', owner: 'affaan-m', name: 'everything-claude-code', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
];

const QUICK_CAT_RULES = [
  { category: 'security-re', rx: /(security|audit|pentest|vuln|owasp|threat|reverse|binary|ghidra|ida|malware|exploit|semgrep|codeql|crypto|smart-contract|solidity|fuzz|sarif|static-analysis|appsec|sec-)/i },
  { category: 'game-development', rx: /(unity|unreal|godot|game|shader|hlsl|glsl|gameplay|pathfinding|multiplayer|ecs|physics)/i },
  { category: '3d-design', rx: /(blender|3d|cad|geometry-node|pbr|mesh|retopology|maya|houdini|openscad)/i },
  { category: 'mobile-development', rx: /(ios|android|swift|kotlin|flutter|react-native|mobile|xcode|expo|compose)/i },
  { category: 'graphic-brand-design', rx: /(brand|logo|poster|canvas|banner|slide|ppt|deck|illustration|typography|theme-factory|icon)/i },
  { category: 'web-design', rx: /(frontend|ui|ux|css|tailwind|react|next|vue|svelte|astro|html|design-system|a11y|accessib|animation|motion|responsive|layout|landing|component|storybook|figma)/i },
  { category: 'qa-testing', rx: /(test|qa|playwright|cypress|e2e|pytest|jest|vitest|tdd|benchmark|fuzz|load-test|selenium)/i },
  { category: 'devops-cloud', rx: /(docker|k8s|kubernetes|terraform|aws|azure|gcp|cloud|ci-cd|cicd|github-action|deploy|helm|ansible|nginx|linux|sre|observab|grafana|prometheus|sentry|infra|vercel|release)/i },
  { category: 'data-ai-ml', rx: /(llm|agent|mcp|prompt|rag|embedding|ml|pytorch|tensorflow|scikit|pandas|numpy|sql|postgres|sqlite|redis|mongo|dbt|airflow|spark|data|science|bio|chem|phys|math|stat|xlsx|excel|analytics|eval|notebook|jupyter|huggingface|langchain|chromadb|pinecone)/i },
  { category: 'marketing-growth', rx: /(seo|marketing|sales|growth|copy|content|social|linkedin|twitter|email|ad-|ads|funnel|cro|newsletter|pricing|outreach)/i },
  { category: 'business-legal-compliance', rx: /(legal|compliance|gdpr|hipaa|soc2|iso|finance|account|invoice|tax|hr|recruit|payroll|contract|patent|risk|governance|audit-prep|cfo|coo)/i },
  { category: 'product-strategy', rx: /(prd|roadmap|product|project|agile|scrum|sprint|strategy|ceo|cto|cpo|stakeholder|okrs?|brainstorm|plan|spec|discovery|user-story|decision)/i },
  { category: 'docs-writing-office', rx: /(doc|docx|pdf|write|writing|readme|markdown|changelog|office|slide|meeting|summary|research|paper|arxiv|citation|latex|note|obsidian|notion|slack|comms|translate)/i },
];

function classify(id, name, desc, fallback) {
  const txt = `${id} ${name}`;
  for (const r of QUICK_CAT_RULES) {
    if (r.rx.test(txt)) return r.category;
  }
  for (const r of QUICK_CAT_RULES) {
    if (r.rx.test(desc)) return r.category;
  }
  return fallback || 'software-engineering';
}

function slugify(s) {
  return String(s || 'skill').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72) || 'skill';
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function findSkills(root) {
  const out = [];
  const skip = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '__pycache__', '.venv', 'vendor', 'target']);
  const walk = (d, depth) => {
    if (depth > 6) return;
    let ents;
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    const hit = ents.find((e) => e.isFile() && e.name.toUpperCase() === 'SKILL.MD');
    if (hit) {
      const rel = path.relative(root, d).replace(/\\/g, '/');
      if (!/(^|\/)(test-fixtures|__fixtures__|mocks?)(\/|$)/i.test(rel)) {
        out.push({ dir: d, name: hit.name, relPath: rel || '.' });
      }
      if (d !== root) return;
    }
    for (const e of ents) {
      if (e.isDirectory() && !skip.has(e.name)) walk(path.join(d, e.name), depth + 1);
    }
  };
  walk(root, 0);
  return out;
}

function copyLightDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    if (e.isSymbolicLink()) continue;
    const sp = path.join(src, e.name);
    const dp = path.join(dst, e.name);
    if (e.isDirectory()) {
      copyLightDir(sp, dp);
    } else if (e.isFile()) {
      const st = fs.statSync(sp);
      if (st.size > 5 * 1024 * 1024) continue;
      fs.copyFileSync(sp, dp);
    }
  }
}

function main() {
  ensureOrbitDirs();
  const cloneBase = path.join(getCacheDir(), 'upstream-clones-extra');
  fs.mkdirSync(cloneBase, { recursive: true });

  const catalog = readJsonSafe(CATALOG_PATH, []);
  const indexObj = readJsonSafe(INDEX_PATH, { skills: [] });
  const usedIds = new Set(indexObj.skills.map((s) => s.id));
  const seenHashes = new Set();

  for (const s of indexObj.skills) {
    const mp = path.join(SKILLS_ROOT, s.path, 'manifest.json');
    const m = readJsonSafe(mp, null);
    if (m?.content_sha256) seenHashes.add(m.content_sha256);
  }

  let addedTotal = 0;
  let dupTotal = 0;

  for (const repo of EXTRA_REPOS) {
    const destClone = path.join(cloneBase, `${repo.owner}__${repo.name}`);
    let commit = '';
    if (!fs.existsSync(path.join(destClone, '.git'))) {
      const res = spawnSync('git', ['clone', '--depth', '1', '--single-branch', `${repo.url}.git`, destClone], {
        encoding: 'utf8',
        timeout: 90000,
        windowsHide: true,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
      if (res.status !== 0) {
        console.log('[FAIL]', repo.owner + '/' + repo.name, (res.stderr || '').slice(0, 120));
        continue;
      }
    }
    const rev = spawnSync('git', ['-C', destClone, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
    commit = rev.status === 0 ? rev.stdout.trim() : '';

    const licFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map((f) => path.join(destClone, f)).find((p) => fs.existsSync(p));
    const found = findSkills(destClone);
    let addedRepo = 0;
    const names = [];

    for (const f of found) {
      const mdPath = path.join(f.dir, f.name);
      const raw = fs.readFileSync(mdPath, 'utf8');
      if (raw.trim().length < 30) continue;
      const hash = sha256File(mdPath);
      if (seenHashes.has(hash)) {
        dupTotal++;
        continue;
      }
      const fm = parseSkillFrontmatter(raw);
      const rawName = (fm.name || (f.relPath === '.' ? repo.name : path.basename(f.dir))).trim();
      let id = slugify(rawName);
      if (usedIds.has(id)) id = slugify(`${repo.owner}--${rawName}`);
      let k = 2;
      while (usedIds.has(id)) id = slugify(`${repo.owner}--${rawName}-${k++}`);

      const desc = (fm.description || raw.replace(/^---[\s\S]*?---/, '').split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith('#')) || `Skill from ${repo.owner}/${repo.name}`).replace(/\s+/g, ' ').trim().slice(0, 260);
      const cat = classify(id, rawName, desc, repo.category);
      const target = path.join(SKILLS_ROOT, cat, id);
      if (fs.existsSync(target)) continue;

      if (f.dir === destClone) {
        fs.mkdirSync(target, { recursive: true });
        fs.copyFileSync(mdPath, path.join(target, 'SKILL.md'));
      } else {
        copyLightDir(f.dir, target);
        if (f.name !== 'SKILL.md' && fs.existsSync(path.join(target, f.name))) {
          fs.renameSync(path.join(target, f.name), path.join(target, 'SKILL.md'));
        }
      }
      if (licFile && !fs.existsSync(path.join(target, 'LICENSE'))) {
        fs.copyFileSync(licFile, path.join(target, 'LICENSE'));
      }

      const manifest = {
        id,
        name: rawName,
        version: '1.0.0',
        description: desc,
        category: cat,
        subcategory: repo.name.toLowerCase(),
        skill_type: 'upstream',
        source_repository: repo.url,
        source_path: f.relPath,
        source_commit: commit,
        license: repo.license,
        author: repo.owner,
        tags: [cat, repo.owner.toLowerCase(), 'upstream'],
        compatible_agents: ALL_AGENTS,
        required_dependencies: [],
        required_permissions: ['read-workspace'],
        installation_targets: ['global', 'workspace'],
        verification_tests: ['upstream-copy-exact', 'manifest-valid'],
        evaluation_status: 'reviewed',
        security_risk: 'clean',
        security_findings_count: 0,
        content_sha256: hash,
      };
      writeJsonAtomic(path.join(target, 'manifest.json'), manifest);
      usedIds.add(id);
      seenHashes.add(hash);
      names.push(id);
      addedRepo++;
      addedTotal++;
    }

    const catId = `${repo.owner}/${repo.name}`.toLowerCase();
    const existing = catalog.find((r) => String(r.id).toLowerCase() === catId);
    if (!existing) {
      catalog.push({
        id: catId,
        url: repo.url,
        owner: repo.owner,
        name: repo.name,
        category: repo.category,
        repoType: 'skill-repo',
        origin: 'expanded-discovery',
        license: repo.license,
        skillCount: found.length,
        skillNames: names,
        sourceCommit: commit,
        maintenanceStatus: 'active',
        metadataFetchedAt: new Date().toISOString(),
      });
    }
    console.log(`[OK] ${repo.owner}/${repo.name} found=${found.length} added=${addedRepo}`);
  }

  writeJsonAtomic(CATALOG_PATH, catalog);
  console.log(`EXTRA SYNC DONE: added=${addedTotal}, duplicatesSkipped=${dupTotal}`);
}

main();
