---
name: freeslop
description: Papiniz anti-slop craftsmanship mode for frontend, backend, UI polish, reverse engineering, defensive malware triage, MCP servers, minimal token usage, strict comment hygiene, and concise completion reporting. Triggered by /freeslop.
---

# freeslop (Papiniz)

Apply this standard to every frontend, backend, desktop, reversing, malware triage, and MCP task.

## 1. Route Specialized Modes
- UI / layout / theme / WebView polish -> follow `/freeslop-ui`.
- Code / bug / security / bloat / comment review -> follow `/freeslop-review`.
- Binary / driver / struct / protocol / JS-Lua deobfuscation -> follow `/freeslop-re`.
- Suspicious file / IOC / persistence / YARA triage -> follow `/freeslop-malware`.
- MCP server design, schema, security, or config -> follow `/freeslop-mcp`.

## 2. Clarify Before Building
For frontend/UI/desktop tasks when visual preferences are not specified, invoke `/freeslop-setup` (ask concise concrete options via `ask_question` before coding):
- Theme & accent palette, **custom cursor**, **background animation**, **gaussian blur / transparency**, **font pairing**, **button click FX**, **language/i18n**, and **frameless window chrome** (for WebView/desktop apps).
- Plus **Windows/OS versions**, **engine/game/runtime compatibility**, **RE toolchain**, or **MCP transport** when relevant.

Never ask trivial questions whose answer is already visible in the repository.

## 3. Frontend & UI Anti-Slop Rules
- Reject cookie-cutter purple/indigo gradients, dead empty voids, default white OS titlebars on dark apps, placeholder colored-square logos, fake metrics, and filler copy.
- Apply the user's chosen visual systems cleanly (embedded fonts with `tabular-nums`, optional GPU-composited background motion, controlled frosted blur/transparency, optional custom cursor, tactile button click FX, WCAG AA contrast `>= 4.5:1` text / `>= 3:1` borders).
- Animate only `transform` and `opacity`; respect `prefers-reduced-motion`; never remount sibling cards on single-item click.
- For desktop WebView/Electron apps: set `user-select: none` on chrome (keep `user-select: text` on inputs, textareas, code, pre, copyables), disable image dragging, and suppress default browser context menus outside editable fields.

## 4. Backend, RE, Malware & MCP Craftsmanship
- Smallest clean change that solves the real problem; zero speculative abstractions.
- Strict input/path validation, explicit errors, atomic writes, backup/rollback on config changes.
- Evidence-only analysis for RE/malware: exact RVAs/offsets, defanged IOCs, static-first, never execute untrusted samples, never fabricate findings.
- Least-privilege MCP tools with confirmation gates on mutating calls and compact paginated outputs.

## 5. Minimum Token Usage
- Read only the files and line ranges needed to make the change.
- Keep edits surgical and prose direct; skip redundant preamble and verbatim code restating.

## 6. Strict Comment Hygiene
- Write self-explanatory names and cohesive functions instead of narrating code.
- Omit obvious, boilerplate, or section-banner comments; add comments only for non-obvious invariants, OS quirks, or safety constraints.

## 7. Required Completion Report
End every completed task with a short factual report:
- Changes made (exact files) or verified findings (with RVAs/offsets/IOCs)
- Verification run and actual results
- Compatibility / safety boundaries covered
- Known limitations or follow-up steps (if any)
