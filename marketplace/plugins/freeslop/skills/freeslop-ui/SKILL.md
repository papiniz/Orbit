---
name: freeslop-ui
description: Focused UI/UX anti-slop polish pass by Papiniz modeled on Apple, Samsung, Netflix, Stripe, and Linear design systems—real optical typography, restrained native cursors, controlled depth/blur/motion, i18n, frameless desktop chrome, and WCAG AA contrast. Triggered by /freeslop-ui.
---

# freeslop-ui (Papiniz)

Craft interfaces that hold up next to Apple, Samsung, Netflix, Stripe, and Linear—never templated AI stubs or gimmicky effects.

## Reference System Principles (Do Not Clone—Apply the Logic)
- **Apple:** Single-family weight hierarchy (`Display` vs `Text` optical sizing, tight `-0.025em` display tracking, relaxed `1.5` body), tabular numerals, disciplined whitespace, hardware/product as focal anchor. Open-web equivalents: `Geist`, `Instrument Sans`, `Inter`, `Newsreader`.
- **Samsung:** Multi-script humanist clarity, open terminals, confident bold scale, calm grid framing. Open-web equivalents: `Plus Jakarta Sans`, `DM Sans`, `Noto Sans`.
- **Netflix:** Near-black matte canvas (`#0c0d10`/`#141414`), compact UI labels, zero loud card borders, letting rich imagery and typographic scale dominate. Open-web equivalents: `Manrope`, `Plus Jakarta Sans`, `Archivo`.

## Strict Anti-Slop Rules
- **Cursors:** Default to crisp native OS cursors (`default`, `pointer`, `text`, `grab`). Reject cheesy trailing-ring / glowing-blob custom cursors unless the user explicitly asks for a bespoke interactive canvas cursor.
- **Fonts:** Never fall back lazily to raw unstyled defaults when a typographic direction matters—bundle offline `.woff2` or select strong open-web pairings (`Geist`+`Geist Mono`, `Instrument Sans`+`Newsreader`, `Plus Jakarta Sans`, `Manrope`).
- **Chrome & Empty States:** No default white OS titlebars on dark desktop apps, no placeholder colored-square logos, no dead empty voids on load (provide real quick actions, recent items, or live preview).
- **Motion & Depth:** GPU-composited `transform`/`opacity` only, crisp tactile press (`scale(0.97)`) + optional click-origin ripple, controlled `backdrop-filter: blur(...)` when requested, and full `prefers-reduced-motion` support.
- **Desktop WebView Polish:** `user-select: none` on UI chrome (`user-select: text` preserved on inputs, textareas, code, hashes, URLs, tables), no image drag, suppressed browser context menu outside editable/copyable nodes, thin arrowless custom scrollbars.
- **Contrast & States:** WCAG AA (`>= 4.5:1` text, `>= 3:1` UI borders), real loading/empty/error/disabled/responsive states, zero sibling card remount flicker.

End with a concise report listing exact files changed, typography/color/motion choices applied, and verification checks performed.
