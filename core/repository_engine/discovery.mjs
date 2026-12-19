import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SEED_REPOSITORIES, DISCOVERY_TOPICS } from './seed_repos.mjs';
import { parseGitHubUrl, saveRepository, detectDuplicates } from './evaluator.mjs';
import { openDatabase } from '../../database/db.mjs';
import { ORBIT_ROOT } from '../paths.mjs';
import { readJsonSafe, writeJsonAtomic } from '../config_manager.mjs';

const CATALOG_JSON_PATH = path.join(ORBIT_ROOT, 'marketplace', 'repositories', 'catalog.json');

function buildHeaders() {
  const headers = {
    'User-Agent': 'ORBIT-Agent-Platform/1.0',
    Accept: 'application/vnd.github+json',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

export async function fetchGitHubRepoMetadata(url) {
  const parsed = parseGitHubUrl(url);
  if (!parsed) throw new Error(`Not a valid GitHub URL: ${url}`);
  if (parsed.isOrgOnly) {
    return {
      ...parsed,
      maintenanceStatus: 'organization',
      metadataFetchedAt: new Date().toISOString(),
      notes: 'GitHub organization/vendor link; browse specific repositories instead of treating as a single skill package.',
    };
  }

  const apiUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.name}`;
  const response = await fetch(apiUrl, { headers: buildHeaders(), signal: AbortSignal.timeout(8000) });

  if (response.status === 404) {
    return {
      ...parsed,
      maintenanceStatus: 'not-found',
      metadataFetchedAt: new Date().toISOString(),
      notes: 'Repository returned HTTP 404 (deleted, renamed, or private).',
    };
  }
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    const head = resolveHeadCommitViaGit(parsed.url);
    return {
      ...parsed,
      sourceCommit: head,
      maintenanceStatus: 'rate-limited',
      metadataFetchedAt: null,
      notes: `GitHub API rate limit reached (remaining=${remaining ?? '0'}). Set GITHUB_TOKEN for full REST discovery; git ls-remote fallback ${head ? 'succeeded' : 'unavailable'}.`,
    };
  }
  if (!response.ok) {
    throw new Error(`GitHub API HTTP ${response.status} for ${parsed.url}`);
  }

  const data = await response.json();
  const daysSincePush = data.pushed_at ? Math.floor((Date.now() - Date.parse(data.pushed_at)) / 86400000) : null;
  const maintenanceStatus = data.archived
    ? 'archived'
    : (daysSincePush !== null && daysSincePush < 90 ? 'active' : daysSincePush !== null && daysSincePush < 365 ? 'maintained' : 'stale');

  return {
    owner: data.owner?.login || parsed.owner,
    name: data.name || parsed.name,
    url: data.html_url || parsed.url,
    description: data.description || null,
    stars: data.stargazers_count ?? null,
    lastUpdated: data.pushed_at || data.updated_at || null,
    license: data.license?.spdx_id && data.license.spdx_id !== 'NOASSERTION' ? data.license.spdx_id : (data.license?.name || null),
    mainLanguage: data.language || null,
    topics: Array.isArray(data.topics) ? data.topics : [],
    defaultBranch: data.default_branch || 'main',
    archived: Boolean(data.archived),
    maintenanceStatus,
    metadataFetchedAt: new Date().toISOString(),
  };
}

export function resolveHeadCommitViaGit(repoUrl) {
  const res = spawnSync('git', ['ls-remote', `${repoUrl}.git`, 'HEAD'], {
    encoding: 'utf8',
    timeout: 8000,
    windowsHide: true,
  });
  if (res.status === 0 && res.stdout) {
    const first = res.stdout.trim().split(/\s+/)[0];
    if (first && /^[0-9a-f]{40}$/i.test(first)) return first;
  }
  return null;
}

export async function searchGitHubTopic(query, { perPage = 10 } = {}) {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=${perPage}`;
  const response = await fetch(url, { headers: buildHeaders(), signal: AbortSignal.timeout(8000) });
  if (response.status === 403 || response.status === 429) {
    return {
      ok: false,
      rateLimited: true,
      tokenRequired: !process.env.GITHUB_TOKEN,
      message: 'GitHub Search API rate limit reached. Set GITHUB_TOKEN environment variable for expanded live searches.',
      items: [],
    };
  }
  if (!response.ok) {
    return { ok: false, message: `GitHub search failed with HTTP ${response.status}`, items: [] };
  }
  const data = await response.json();
  return {
    ok: true,
    totalCount: data.total_count || 0,
    items: (data.items || []).map((item) => ({
      id: `${item.owner?.login}/${item.name}`.toLowerCase(),
      url: item.html_url,
      owner: item.owner?.login,
      name: item.name,
      description: item.description,
      stars: item.stargazers_count,
      lastUpdated: item.pushed_at,
      license: item.license?.spdx_id || null,
      mainLanguage: item.language,
      topics: item.topics || [],
    })),
  };
}

export function seedRepositoriesFromCatalog() {
  const diskCatalog = fs.existsSync(CATALOG_JSON_PATH) ? readJsonSafe(CATALOG_JSON_PATH, []) : [];
  const byUrl = new Map();
  for (const item of diskCatalog) {
    byUrl.set(item.url.toLowerCase(), item);
  }

  const saved = [];
  for (const seed of SEED_REPOSITORIES) {
    const parsed = parseGitHubUrl(seed.url);
    if (!parsed) continue;
    const cached = byUrl.get(parsed.url.toLowerCase()) || {};
    const repo = {
      id: `${parsed.owner}/${parsed.name}`.toLowerCase(),
      url: parsed.url,
      owner: parsed.owner,
      name: parsed.name,
      category: seed.category,
      repoType: cached.repoType || seed.repoType,
      description: cached.description || null,
      stars: cached.stars ?? null,
      lastUpdated: cached.lastUpdated || null,
      license: cached.license || null,
      mainLanguage: cached.mainLanguage || null,
      topics: cached.topics || [],
      skillCount: cached.skillCount || 0,
      skillNames: cached.skillNames || [],
      supportedAgents: cached.supportedAgents || (seed.repoType === 'skill-repo' ? ['antigravity', 'opencode', 'kimi', 'claude', 'codex'] : []),
      securityStatus: cached.securityStatus || 'unscanned',
      evaluationSource: cached.evaluationSource || 'automated-heuristic',
      evaluationStatus: cached.evaluationStatus || undefined,
      maintenanceStatus: cached.maintenanceStatus || (parsed.isOrgOnly ? 'organization' : 'unverified'),
      sourceCommit: cached.sourceCommit || null,
      metadataFetchedAt: cached.metadataFetchedAt || null,
      notes: cached.notes || (parsed.isOrgOnly ? 'Organization/vendor link (not a single skill package).' : null),
    };
    saveRepository(repo);
    saved.push(repo);
  }

  for (const extra of diskCatalog) {
    const lower = extra.url.toLowerCase();
    if (!saved.some((r) => r.url.toLowerCase() === lower)) {
      saveRepository(extra);
      saved.push(extra);
    }
  }

  return saved;
}

export function listRepositories({ category = null, repoType = null, search = null } = {}) {
  const db = openDatabase();
  const clauses = [];
  const params = [];
  if (category) { clauses.push('category = ?'); params.push(category); }
  if (repoType) { clauses.push('repo_type = ?'); params.push(repoType); }
  if (search) {
    clauses.push('(name LIKE ? OR owner LIKE ? OR description LIKE ? OR url LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.prepare(`SELECT * FROM repositories ${where} ORDER BY COALESCE(stars, -1) DESC, name ASC`).all(...params).map((r) => ({
    ...r,
    topics: JSON.parse(r.topics_json || '[]'),
    releases: JSON.parse(r.releases_json || '[]'),
    skillNames: JSON.parse(r.skill_names_json || '[]'),
    supportedAgents: JSON.parse(r.supported_agents_json || '[]'),
    dependencies: JSON.parse(r.dependencies_json || '[]'),
    evaluationScores: JSON.parse(r.evaluation_scores_json || '{}'),
  }));
}

export function saveCatalogSnapshot(repos) {
  writeJsonAtomic(CATALOG_JSON_PATH, repos);
}

export function getRepositoryStats() {
  const repos = listRepositories();
  return {
    total: repos.length,
    inspected: repos.filter((r) => Boolean(r.metadata_fetched_at)).length,
    verified: repos.filter((r) => r.evaluation_status === 'verified').length,
    reviewed: repos.filter((r) => r.evaluation_status === 'reviewed').length,
    experimental: repos.filter((r) => r.evaluation_status === 'experimental').length,
    deprecatedOrMissing: repos.filter((r) => r.evaluation_status === 'deprecated' || r.maintenance_status === 'not-found').length,
    totalDiscoveredSkills: repos.reduce((sum, r) => sum + (r.skill_count || 0), 0),
    duplicates: detectDuplicates(repos).length,
    discoveryTopics: DISCOVERY_TOPICS,
  };
}
