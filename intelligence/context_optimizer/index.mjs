import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { estimateTokens } from '../../core/skill_manager/manifest.mjs';
import { routeSkillsForTask } from '../skill_router/index.mjs';
import { routeToolsForTask } from '../tool_router/index.mjs';
import { scanProjectContext } from '../project_intelligence/index.mjs';
import { openDatabase } from '../../database/db.mjs';

export function deduplicateChunks(chunks) {
  const seenHashes = new Set();
  const unique = [];
  let duplicateCount = 0;

  for (const chunk of chunks) {
    const normalized = String(chunk.text || '').replace(/\s+/g, ' ').trim();
    if (!normalized) continue;
    const hash = crypto.createHash('sha256').update(normalized).digest('hex');
    if (seenHashes.has(hash)) {
      duplicateCount += 1;
      continue;
    }
    seenHashes.add(hash);
    unique.push(chunk);
  }
  return { unique, duplicateCount };
}

export function compressWhitespace(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function optimizeContextForTask({ task, rootPath = null, chunks = null, maxFiles = 12, persist = true }) {
  const skillRouting = routeSkillsForTask(task);
  const toolRouting = routeToolsForTask(task);
  const taskTerms = String(task || '').toLowerCase().split(/[^a-z0-9_]+/).filter((w) => w.length >= 3);

  let workingChunks = [];
  if (Array.isArray(chunks)) {
    workingChunks = chunks.map((c, idx) => ({ id: c.id || `chunk-${idx}`, text: c.text || String(c) }));
  } else if (rootPath && fs.existsSync(rootPath)) {
    const proj = scanProjectContext(rootPath, { maxFiles: 250 });
    const scoredFiles = proj.files.map((f) => {
      const fLow = f.path.toLowerCase();
      let score = taskTerms.filter((t) => fLow.includes(t)).length * 3;
      if (fLow.endsWith('readme.md') || fLow.endsWith('package.json')) score += 2;
      if (f.size < 20000) score += 1;
      return { ...f, score };
    }).sort((a, b) => b.score - a.score || a.size - b.size).slice(0, maxFiles);

    for (const f of scoredFiles) {
      const abs = path.join(rootPath, f.path);
      if (f.size > 60000) continue;
      workingChunks.push({ id: f.path, text: fs.readFileSync(abs, 'utf8') });
    }
  }

  const rawText = workingChunks.map((c) => c.text).join('\n');
  const rawTokens = estimateTokens(rawText);
  const { unique, duplicateCount } = deduplicateChunks(workingChunks);
  const compressedChunks = unique.map((c) => ({ id: c.id, text: compressWhitespace(c.text) }));
  const optimizedTokens = estimateTokens(compressedChunks.map((c) => c.text).join('\n'));
  const savedTokens = Math.max(0, rawTokens - optimizedTokens);

  const report = {
    task,
    primaryDomain: skillRouting.primaryDomain,
    measurementType: 'estimated',
    rawTokens,
    optimizedTokens,
    savedTokens,
    duplicateCount,
    selectedChunkIds: compressedChunks.map((c) => c.id),
    selectedSkills: skillRouting.selectedSkills,
    skippedSkillsCount: skillRouting.skippedSkillsCount,
    recommendedTools: toolRouting.recommendedTools,
    suppressedToolsCount: toolRouting.suppressedCount,
    note: 'All token counts are estimated using chars/4 heuristic; actual provider token usage may differ.',
    recordedAt: new Date().toISOString(),
  };

  if (persist) {
    try {
      const db = openDatabase();
      db.prepare(`
        INSERT INTO token_metrics (
          project_path, task_domain, measurement_type, context_tokens, raw_tokens,
          saved_tokens, duplicate_count, skills_loaded_json, skills_skipped_count,
          tools_selected_json, recorded_at
        ) VALUES (?, ?, 'estimated', ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        rootPath || null,
        report.primaryDomain,
        optimizedTokens,
        rawTokens,
        savedTokens,
        duplicateCount,
        JSON.stringify(skillRouting.selectedSkills.map((s) => s.id)),
        skillRouting.skippedSkillsCount,
        JSON.stringify(toolRouting.recommendedTools.map((t) => t.id)),
        report.recordedAt
      );
    } catch { /* ignore */ }
  }

  return report;
}

export function getTokenAnalyticsSummary() {
  const db = openDatabase();
  const rows = db.prepare('SELECT * FROM token_metrics ORDER BY id DESC LIMIT 100').all();
  const totalRaw = rows.reduce((s, r) => s + r.raw_tokens, 0);
  const totalOptimized = rows.reduce((s, r) => s + r.context_tokens, 0);
  const totalSaved = rows.reduce((s, r) => s + r.saved_tokens, 0);
  const totalDuplicates = rows.reduce((s, r) => s + r.duplicate_count, 0);
  return {
    measurementType: 'estimated',
    runsCount: rows.length,
    totalEstimatedRawTokens: totalRaw,
    totalEstimatedOptimizedTokens: totalOptimized,
    totalEstimatedSavedTokens: totalSaved,
    totalDuplicatesRemoved: totalDuplicates,
    recentRuns: rows.slice(0, 15).map((r) => ({
      ...r,
      skillsLoaded: JSON.parse(r.skills_loaded_json || '[]'),
      toolsSelected: JSON.parse(r.tools_selected_json || '[]'),
    })),
    note: 'Values represent estimated context tokens (chars/4) recorded by ORBIT Context Optimizer, not provider-billed API invoices.',
  };
}
