import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readJsonSafe, writeJsonAtomic } from '../core/config_manager.mjs';
import { parseSkillFrontmatter } from '../adapters/agents/shared/helpers.mjs';
import { scanDirectory } from '../core/security_engine/scanner.mjs';
import { getCacheDir, ensureOrbitDirs } from '../core/paths.mjs';

const CATALOG_PATH = path.resolve('marketplace/repositories/catalog.json');
const SKILLS_ROOT = path.resolve('marketplace/skills');
const INDEX_PATH = path.resolve('marketplace/skills/_index.json');
const ALL_AGENTS = ['antigravity', 'opencode', 'kimi', 'claude', 'codex', 'gemini-cli', 'cursor', 'windsurf', 'cline', 'roo-code'];

const DOMAIN_REPOS = [
  { url: 'https://github.com/gmh5225/awesome-game-security', owner: 'gmh5225', name: 'awesome-game-security', category: 'windows-kernel', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/microsoft/win-dev-skills', owner: 'microsoft', name: 'win-dev-skills', category: 'windows-kernel', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/zhaoxuya520/reverse-skill', owner: 'zhaoxuya520', name: 'reverse-skill', category: 'security-re', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/2233admin/reverse-skill-evolver', owner: '2233admin', name: 'reverse-skill-evolver', category: 'security-re', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/Masriyan/Claude-Code-CyberSecurity-Skill', owner: 'Masriyan', name: 'Claude-Code-CyberSecurity-Skill', category: 'security-re', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/mrphrazer/agentic-malware-analysis', owner: 'mrphrazer', name: 'agentic-malware-analysis', category: 'security-re', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/freshtechbro/claudedesignskills', owner: 'freshtechbro', name: 'claudedesignskills', category: 'web-design', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/nexu-io/open-design', owner: 'nexu-io', name: 'open-design', category: 'web-design', repoType: 'skill-repo', license: 'See upstream' },
  { url: 'https://github.com/github/awesome-copilot', owner: 'github', name: 'awesome-copilot', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
  { url: 'https://github.com/sickn33/antigravity-awesome-skills', owner: 'sickn33', name: 'antigravity-awesome-skills', category: 'software-engineering', repoType: 'skill-repo', license: 'MIT' },
];

const RULES = [
  { category: 'windows-kernel', rx: /(windows-kernel|kernel-driver|kmdf|wdm|wdk|umdf|minifilter|windbg|patchguard|kpp\b|dse\b|driver-sign|hvci|vbs\b|eprocess|ethread|mmvad|piddb|mmunloaded|irql|ioctl|win-dev|win32|ntdll|ntoskrnl|internals|bugcheck|bsod|edr|etw|amsi|syscall|windows-revers|windows-driver)/i },
  { category: 'security-re', rx: /(reverse|ghidra|ida-|idapython|radare|rizin|x64dbg|ollydbg|binary|disassembl|decompil|malware|unpack|deobfuscat|yara|pe-format|elf|firmware|frida|security|audit|pentest|vuln|owasp|threat|exploit|pwn|ctf|sast|semgrep|codeql|fuzz|appsec|crypto|forensic|pcap|protocol-re)/i },
  { category: 'game-development', rx: /(unity|unreal|godot|game-dev|gamedev|shader|hlsl|glsl|gameplay|pathfinding|multiplayer|ecs|physics|anti-cheat)/i },
  { category: '3d-design', rx: /(blender|3d-|threejs|webgl|cad|geometry-node|pbr|mesh|retopology|maya|houdini|openscad)/i },
  { category: 'graphic-brand-design', rx: /(brand|logo|poster|canvas|banner|slide|ppt|deck|illustration|typography|theme-factory|icon-design|figma)/i },
  { category: 'web-design', rx: /(frontend|ui-|ux-|ui\/ux|css|tailwind|react|next|vue|svelte|astro|html|design-system|a11y|accessib|animation|motion|framer|gsap|responsive|layout|landing|component|storybook|web-design|premium-frontend|unslop|anti-slop)/i },
  { category: 'mobile-development', rx: /(ios|android|swift|kotlin|flutter|react-native|mobile|xcode|expo|compose)/i },
  { category: 'qa-testing', rx: /(test|qa-|playwright|cypress|e2e|pytest|jest|vitest|tdd|benchmark|load-test|selenium)/i },
  { category: 'devops-cloud', rx: /(docker|k8s|kubernetes|terraform|aws|azure|gcp|cloud|ci-cd|cicd|github-action|deploy|helm|ansible|nginx|linux|sre|observab|grafana|prometheus|sentry|infra|vercel|release)/i },
  { category: 'data-ai-ml', rx: /(llm|agent|mcp|prompt|rag|embedding|ml|pytorch|tensorflow|scikit|pandas|numpy|sql|postgres|sqlite|redis|mongo|dbt|spark|data|science|xlsx|excel|analytics|eval|notebook|huggingface|langchain)/i },
  { category: 'marketing-growth', rx: /(seo|marketing|sales|growth|copy|content|social|linkedin|email|ad-|ads|funnel|cro|newsletter|pricing)/i },
  { category: 'business-legal-compliance', rx: /(legal|compliance|gdpr|hipaa|soc2|iso|finance|account|invoice|tax|hr|recruit|payroll|contract|governance)/i },
  { category: 'product-strategy', rx: /(prd|roadmap|product|project|agile|scrum|sprint|strategy|ceo|cto|cpo|stakeholder|okr|brainstorm|plan|spec)/i },
  { category: 'docs-writing-office', rx: /(doc|docx|pdf|write|writing|readme|markdown|changelog|office|meeting|summary|research|paper|arxiv|notion|slack|comms)/i },
];

function classify(id, name, desc, relPath, fallback) {
  const head = `${id} ${name} ${relPath}`;
  for (const r of RULES) {
    if (r.rx.test(head)) return r.category;
  }
  for (const r of RULES) {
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
    if (depth > 7) return;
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
    if (e.isDirectory()) copyLightDir(sp, dp);
    else if (e.isFile()) {
      if (fs.statSync(sp).size > 5 * 1024 * 1024) continue;
      fs.copyFileSync(sp, dp);
    }
  }
}

function main() {
  ensureOrbitDirs();
  const cloneBase = path.join(getCacheDir(), 'upstream-clones-domain');
  fs.mkdirSync(cloneBase, { recursive: true });

  const catalog = readJsonSafe(CATALOG_PATH, []);
  const indexObj = readJsonSafe(INDEX_PATH, { skills: [] });
  const usedIds = new Set(indexObj.skills.map((s) => s.id));
  const seenHashes = new Set();

  for (const s of indexObj.skills) {
    const m = readJsonSafe(path.join(SKILLS_ROOT, s.path, 'manifest.json'), null);
    if (m?.content_sha256) seenHashes.add(m.content_sha256);
  }

  let addedTotal = 0;
  let dupTotal = 0;
  const catAdded = {};

  for (const repo of DOMAIN_REPOS) {
    const destClone = path.join(cloneBase, `${repo.owner}__${repo.name}`);
    if (!fs.existsSync(path.join(destClone, '.git'))) {
      const res = spawnSync('git', ['clone', '--depth', '1', '--single-branch', `${repo.url}.git`, destClone], {
        encoding: 'utf8',
        timeout: 120000,
        windowsHide: true,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
      if (res.status !== 0) {
        console.log('[FAIL]', repo.owner + '/' + repo.name, (res.stderr || '').trim().slice(0, 140));
        continue;
      }
    }
    const rev = spawnSync('git', ['-C', destClone, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
    const commit = rev.status === 0 ? rev.stdout.trim() : '';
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
      const cat = classify(id, rawName, desc, f.relPath, repo.category);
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

      const sec = scanDirectory(target, { entityType: 'upstream-skill', entityId: id, persist: false });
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
        evaluation_status: sec.passed ? 'reviewed' : 'experimental',
        security_risk: sec.riskLevel,
        security_findings_count: sec.findings.length,
        content_sha256: hash,
      };
      writeJsonAtomic(path.join(target, 'manifest.json'), manifest);
      usedIds.add(id);
      seenHashes.add(hash);
      names.push(id);
      addedRepo++;
      addedTotal++;
      catAdded[cat] = (catAdded[cat] || 0) + 1;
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
        origin: 'domain-expansion',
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
  console.log(`DOMAIN SYNC DONE: added=${addedTotal}, duplicatesSkipped=${dupTotal}`);
  console.log('Added by category:', catAdded);
}

main();
