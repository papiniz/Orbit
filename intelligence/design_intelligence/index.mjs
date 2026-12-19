export const DESIGN_PRINCIPLES_REFERENCES = [
  { brand: 'Apple', focus: 'Product storytelling, restraint, generous negative space, crisp typographic hierarchy, physical-feeling motion curves.' },
  { brand: 'Samsung', focus: 'High-contrast product showcase pacing, modular feature grids, clear hardware specification hierarchy.' },
  { brand: 'Netflix', focus: 'Content-first dark surfaces, immediate visual discovery, low-friction focus states, predictable row rhythm.' },
  { brand: 'Sony', focus: 'Precision technical aesthetic, disciplined grid alignment, deliberate typographic tension.' },
  { brand: 'Microsoft', focus: 'Cross-platform accessibility, clear semantic states, scalable enterprise density.' },
  { brand: 'Stripe', focus: 'Editorial clarity, crisp tabular numbers, interactive technical documentation, restrained accent usage.' },
  { brand: 'Linear', focus: 'High-signal dark UI, hairline borders, keyboard-first workflows, zero decorative clutter.' },
  { brand: 'Vercel', focus: 'High-contrast monochrome system, sharp typographic scale, clear developer status feedback.' },
  { brand: 'Notion', focus: 'Quiet chrome, content sovereignty, predictable spacing tokens, calm affordances.' },
  { brand: 'Figma', focus: 'Dense tool precision, clear spatial grouping, legible inspector controls.' },
  { brand: 'Arc', focus: 'Expressive identity grounded in clear spatial metaphors and smooth transitions.' },
  { brand: 'GitHub', focus: 'Information density with strong visual scanning, unambiguous status badges, accessible contrast.' },
];

export const ANTI_GENERIC_CHECKS = [
  { id: 'overused-purple-gradient', label: 'Unjustified purple/blue gradient', regex: /linear-gradient\([^)]*(#6366f1|#8b5cf6|#7c3aed|purple|violet)[^)]*(#3b82f6|#ec4899|blue|pink)/i },
  { id: 'excessive-glassmorphism', label: 'Heavy backdrop blur glassmorphism everywhere', regex: /backdrop-filter\s*:\s*blur\((1[5-9]|[2-9]\d)px\)/i },
  { id: 'fake-testimonial', label: 'Placeholder/generic testimonial name', regex: /(Sarah Johnson|John Doe|Jane Smith|Acme Corp|10x faster|100,000\+ happy customers)/i },
  { id: 'placeholder-copy', label: 'Lorem ipsum or unfinished placeholder text', regex: /lorem ipsum|TODO:\s*(add|implement|replace)|coming soon\.\.\./i },
  { id: 'empty-handler', label: 'Empty click/action handler', regex: /onClick\s*=\s*\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}/ },
  { id: 'ai-buzzword-hero', label: 'Generic AI hero copy cliché', regex: /(supercharge your workflow|unlock the power of ai|revolutionize the way you|next-generation ai-powered)/i },
];

export function evaluateDesignArtifact(content, { domain = 'web-design' } = {}) {
  const text = String(content || '');
  const flags = [];
  for (const check of ANTI_GENERIC_CHECKS) {
    if (check.regex.test(text)) {
      flags.push({ id: check.id, label: check.label, severity: check.id === 'placeholder-copy' || check.id === 'empty-handler' ? 'high' : 'medium' });
    }
  }
  const hasReducedMotion = /prefers-reduced-motion/i.test(text);
  const hasResponsiveMedia = /@media\s*\(|grid-template-columns|clamp\(/i.test(text);
  const hasSemanticFocus = /:focus-visible|aria-label/i.test(text);

  return {
    domain,
    slopFlags: flags,
    qualitySignals: {
      hasReducedMotion,
      hasResponsiveLayout: hasResponsiveMedia,
      hasAccessibilityHooks: hasSemanticFocus,
    },
    passed: flags.filter((f) => f.severity === 'high').length === 0,
    note: 'Static heuristic check only. Pair with browser visual QA and contrast checks for final verification.',
  };
}
