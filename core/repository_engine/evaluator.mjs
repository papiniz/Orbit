import { openDatabase } from '../../database/db.mjs';

export function parseGitHubUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const cleaned = url.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  const repoMatch = cleaned.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)$/i);
  if (repoMatch) {
    return { owner: repoMatch[1], name: repoMatch[2], isOrgOnly: false, url: `https://github.com/${repoMatch[1]}/${repoMatch[2]}` };
  }
  const orgMatch = cleaned.match(/^https?:\/\/github\.com\/([^/]+)$/i);
  if (orgMatch) {
    return { owner: orgMatch[1], name: orgMatch[1], isOrgOnly: true, url: `https://github.com/${orgMatch[1]}` };
  }
  return null;
}

export function evaluateRepository(repo) {
  const isOrg = repo.repo_type?.startsWith('organization') || repo.repo_type === 'engine';
  const hasRealMetadata = repo.metadata_fetched_at != null;
  const daysSinceUpdate = repo.last_updated
    ? Math.max(0, Math.floor((Date.now() - Date.parse(repo.last_updated)) / 86400000))
    : null;

  const quality = repo.skill_count > 0 ? Math.min(5, 3 + Math.log10(repo.skill_count + 1)) : (repo.repo_type === 'tool' || repo.repo_type === 'mcp-server' ? 3.5 : 2.5);
  const maintenance = daysSinceUpdate === null ? 2 : (daysSinceUpdate < 60 ? 5 : daysSinceUpdate < 180 ? 4 : daysSinceUpdate < 365 ? 3 : 2);
  const license = repo.license ? 5 : 2;
  const documentation = repo.description ? 3.5 : 2;
  const originality = repo.repo_type === 'awesome-list' ? 2.5 : 4;
  const compatibility = (repo.supported_agents?.length || 0) >= 3 ? 4.5 : (repo.supported_agents?.length || 0) >= 1 ? 3.5 : 2.5;
  const security = repo.security_status === 'clean' ? 5 : repo.security_status === 'reviewed' ? 4 : 2.5;
  const practicalValue = isOrg ? 3.5 : (repo.repo_type === 'skill-repo' || repo.repo_type === 'mcp-server' ? 4.2 : 3.2);

  let evaluationStatus = 'unverified';
  if (repo.evaluation_source === 'human-verified') {
    evaluationStatus = repo.evaluation_status || 'verified';
  } else if (hasRealMetadata && repo.maintenance_status === 'not-found') {
    evaluationStatus = 'deprecated';
  } else if (hasRealMetadata && repo.security_status === 'clean' && repo.license) {
    evaluationStatus = 'reviewed';
  } else if (hasRealMetadata) {
    evaluationStatus = 'experimental';
  }

  return {
    evaluationStatus,
    evaluationSource: repo.evaluation_source || 'automated-heuristic',
    scores: {
      quality: Number(quality.toFixed(1)),
      originality: Number(originality.toFixed(1)),
      maintenance: Number(maintenance.toFixed(1)),
      documentation: Number(documentation.toFixed(1)),
      compatibility: Number(compatibility.toFixed(1)),
      security: Number(security.toFixed(1)),
      license: Number(license.toFixed(1)),
      practicalValue: Number(practicalValue.toFixed(1)),
      note: 'Automated heuristic scores are NOT human-verified benchmarks.',
    },
  };
}

export function detectDuplicates(repositories) {
  const seenUrls = new Map();
  const seenSkillNames = new Map();
  const duplicates = [];

  for (const repo of repositories) {
    const key = repo.url.toLowerCase();
    if (seenUrls.has(key)) {
      duplicates.push({ repoId: repo.id, duplicateOf: seenUrls.get(key), reason: 'identical-url' });
    } else {
      seenUrls.set(key, repo.id);
    }

    for (const sName of repo.skillNames || []) {
      const sKey = sName.toLowerCase().trim();
      if (!sKey) continue;
      if (seenSkillNames.has(sKey) && seenSkillNames.get(sKey) !== repo.id) {
        duplicates.push({ skillName: sName, repoId: repo.id, duplicateOf: seenSkillNames.get(sKey), reason: 'shared-skill-name' });
      } else {
        seenSkillNames.set(sKey, repo.id);
      }
    }
  }
  return duplicates;
}

export function saveRepository(repo) {
  const db = openDatabase();
  const evalResult = evaluateRepository({
    ...repo,
    supported_agents: repo.supportedAgents || [],
    skill_count: repo.skillCount || 0,
    last_updated: repo.lastUpdated || null,
    metadata_fetched_at: repo.metadataFetchedAt || null,
    security_status: repo.securityStatus || 'unscanned',
    repo_type: repo.repoType || 'skill-repo',
    maintenance_status: repo.maintenanceStatus || 'unknown',
    evaluation_source: repo.evaluationSource || 'automated-heuristic',
  });

  db.prepare(`
    INSERT INTO repositories (
      id, url, owner, name, description, category, repo_type, stars, last_updated,
      license, main_language, topics_json, releases_json, skill_count, skill_names_json,
      supported_agents_json, installation_method, dependencies_json, security_status,
      duplicate_of, evaluation_status, evaluation_source, evaluation_scores_json,
      maintenance_status, source_commit, metadata_fetched_at, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      url = excluded.url,
      description = COALESCE(excluded.description, repositories.description),
      category = excluded.category,
      repo_type = excluded.repo_type,
      stars = COALESCE(excluded.stars, repositories.stars),
      last_updated = COALESCE(excluded.last_updated, repositories.last_updated),
      license = COALESCE(excluded.license, repositories.license),
      main_language = COALESCE(excluded.main_language, repositories.main_language),
      topics_json = excluded.topics_json,
      skill_count = MAX(excluded.skill_count, repositories.skill_count),
      skill_names_json = excluded.skill_names_json,
      supported_agents_json = excluded.supported_agents_json,
      evaluation_status = excluded.evaluation_status,
      evaluation_source = excluded.evaluation_source,
      evaluation_scores_json = excluded.evaluation_scores_json,
      maintenance_status = excluded.maintenance_status,
      source_commit = COALESCE(excluded.source_commit, repositories.source_commit),
      metadata_fetched_at = COALESCE(excluded.metadata_fetched_at, repositories.metadata_fetched_at),
      notes = COALESCE(excluded.notes, repositories.notes)
  `).run(
    repo.id,
    repo.url,
    repo.owner,
    repo.name,
    repo.description || null,
    repo.category || 'software-engineering',
    repo.repoType || 'skill-repo',
    repo.stars ?? null,
    repo.lastUpdated || null,
    repo.license || null,
    repo.mainLanguage || null,
    JSON.stringify(repo.topics || []),
    JSON.stringify(repo.releases || []),
    repo.skillCount || 0,
    JSON.stringify(repo.skillNames || []),
    JSON.stringify(repo.supportedAgents || []),
    repo.installationMethod || 'orbit-skill-import',
    JSON.stringify(repo.dependencies || []),
    repo.securityStatus || 'unscanned',
    repo.duplicateOf || null,
    repo.evaluationStatus || evalResult.evaluationStatus,
    repo.evaluationSource || evalResult.evaluationSource,
    JSON.stringify(evalResult.scores),
    repo.maintenanceStatus || 'unknown',
    repo.sourceCommit || null,
    repo.metadataFetchedAt || null,
    repo.notes || null
  );
}
