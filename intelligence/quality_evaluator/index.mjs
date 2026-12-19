import { evaluateDesignArtifact } from '../design_intelligence/index.mjs';

const CODE_SLOP_CHECKS = [
  { id: 'empty-function', severity: 'high', regex: /function\s+\w+\s*\([^)]*\)\s*\{\s*\}/, message: 'Empty function body detected.' },
  { id: 'todo-stub', severity: 'medium', regex: /\/\/\s*TODO:|#\s*TODO:|throw new Error\(['"]not implemented/i, message: 'Unfinished placeholder or TODO stub detected.' },
  { id: 'fake-test-pass', severity: 'high', regex: /expect\s*\(\s*true\s*\)\s*\.toBe\s*\(\s*true\s*\)|assert\.ok\s*\(\s*true\s*\)/, message: 'Tautological fake assertion detected.' },
  { id: 'swallowed-catch', severity: 'medium', regex: /catch\s*\([^)]*\)\s*\{\s*\}/, message: 'Empty catch block silently swallows errors.' },
];

export function evaluateArtifactQuality(content, { type = 'code' } = {}) {
  const text = String(content || '');
  const findings = [];

  for (const check of CODE_SLOP_CHECKS) {
    if (check.regex.test(text)) {
      findings.push({ id: check.id, severity: check.severity, message: check.message });
    }
  }

  let designReport = null;
  if (type === 'web-design' || type === 'ui' || /<html|class=|linear-gradient|backdrop-filter/i.test(text)) {
    designReport = evaluateDesignArtifact(text);
    for (const f of designReport.slopFlags) {
      findings.push({ id: f.id, severity: f.severity, message: f.label });
    }
  }

  const highCount = findings.filter((f) => f.severity === 'high').length;
  const medCount = findings.filter((f) => f.severity === 'medium').length;
  const score = Math.max(0, 100 - highCount * 20 - medCount * 8);

  return {
    type,
    score,
    passed: highCount === 0,
    findings,
    designReport,
    measurementType: 'heuristic-static-analysis',
  };
}
