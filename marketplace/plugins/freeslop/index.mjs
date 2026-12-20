const SLOP_PATTERNS = [
  /linear-gradient\([^)]*(#6366f1|#8b5cf6|#a855f7|purple|indigo)/i,
  /backdrop-filter\s*:\s*blur\(/i,
  /unlock the (power|future) of/i,
  /10,?000\+\s*(teams|users|developers)/i,
  /lorem ipsum/i,
];

const NOISY_COMMENT_PATTERNS = [
  /\/\/\s*(increment|decrement|initialize|set|get|return|loop through|handle)\b/i,
  /\/\/\s*TODO\b/i,
  /\/\/\s*end of\b/i,
];

export function buildDiscoveryQuestions(context = {}) {
  const qs = [];
  if (!context.theme && !context.colors) {
    qs.push({
      id: 'theme_palette',
      question: 'Which visual theme and accent palette should this interface use?',
      options: ['Dark minimal (high contrast neutral + 1 accent)', 'Light editorial (warm paper + dark ink)', 'Auto dark/light polarity', 'Custom brand colors'],
    });
  }
  if (!context.windowsVersions && (context.platform === 'windows' || context.desktop)) {
    qs.push({
      id: 'windows_compat',
      question: 'Which Windows versions and architectures must be supported?',
      options: ['Windows 11 22H2+ (x64)', 'Windows 10 21H2+ and Windows 11 (x64)', 'Windows 10/11 (x64 + ARM64)', 'Cross-platform (Windows, Linux, macOS)'],
    });
  }
  if (!context.targetEnv && context.domain === 'game') {
    qs.push({
      id: 'engine_compat',
      question: 'Which game engine, runtime, or compatibility target applies?',
      options: ['Unity (C#)', 'Unreal Engine (C++/Blueprints)', 'Godot 4 (GDScript)', 'Custom C++/DirectX/Vulkan'],
    });
  }
  if (!context.stack && (context.frontend || context.backend)) {
    qs.push({
      id: 'stack_target',
      question: 'Which backend and frontend constraints apply?',
      options: ['Zero-dependency vanilla HTML/CSS/JS', 'React / Next.js / TypeScript', 'Go / Node.js API + WebView2 UI', 'Keep existing repo stack unchanged'],
    });
  }
  return qs;
}

export function auditOutput(text = '', options = {}) {
  const findings = [];
  for (const re of SLOP_PATTERNS) {
    if (re.test(text)) {
      findings.push({ kind: 'slop', pattern: re.source });
    }
  }
  if (options.strictCommentHygiene !== false) {
    const lines = String(text).split(/\r?\n/);
    let noisy = 0;
    for (const line of lines) {
      if (NOISY_COMMENT_PATTERNS.some((re) => re.test(line))) noisy += 1;
    }
    if (noisy > 0) {
      findings.push({ kind: 'comment_noise', count: noisy });
    }
  }
  return {
    ok: findings.length === 0,
    author: 'Papiniz',
    plugin: 'freeslop',
    findings,
  };
}

export async function healthCheck(ctx) {
  return {
    ok: ctx.hasPermission('read:catalog') && ctx.hasPermission('read:agents'),
    plugin: ctx.pluginId || 'freeslop',
    author: 'Papiniz',
    capabilities: ['discovery-questions', 'ui-anti-slop-audit', 'comment-hygiene', 'token-efficiency', 'completion-report'],
    checkedAt: new Date().toISOString(),
  };
}
