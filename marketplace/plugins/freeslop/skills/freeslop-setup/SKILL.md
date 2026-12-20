---
name: freeslop-setup
description: Upfront discovery questions by Papiniz to confirm frontend visual craft (custom cursor, background animation, gaussian blur/transparency, fonts, button click effects, language/i18n, frameless window), Windows/OS versions, game/engine compatibility, RE tooling, and MCP transport before building. Triggered by /freeslop-setup.
---

# freeslop-setup (Papiniz)

Before implementing an underspecified request, ask concise, concrete multiple-choice questions (`ask_question` when available) covering only what cannot be inferred from the repository.

## Frontend / Web / Desktop UI Questions
1. **Theme & palette:** Dark obsidian / Light editorial / Auto dark-light / Custom brand accent.
2. **Cursor:** Native OS cursor (Apple/Samsung/Netflix standard — recommended) / Subtle bespoke editorial or crosshair cursor (no cheesy trailing-ring blobs).
3. **Typography / fonts:** Apple-style neo-grotesque (`Geist` / `Instrument Sans` / `Inter`) / Editorial serif+sans (`Newsreader` + `Instrument Sans`) / Samsung-Netflix geometric bold (`Plus Jakarta Sans` / `Manrope` + `Geist Mono`) / Native system fonts.
4. **Background motion:** Static calm matte / Subtle ambient glow / Fine animated blueprint grid / Scroll-driven parallax depth.
5. **Gaussian blur & transparency:** Crisp opaque matte / Light frosted glass (`backdrop-filter: blur`) / Deep translucent Mica/Acrylic feel.
6. **Language / i18n:** Auto-detect OS language + TR/EN toggle / Turkish only / English only / Multi-language JSON.
7. **Button click & micro-interaction FX:** Tactile press (`scale(0.97)`) / Subtle ripple burst / Specular edge shimmer / Instant minimal snap.
8. **Window chrome (desktop WebView/Electron):** Custom frameless titlebar with native drag/resize/controls + custom icon / Standard OS titlebar.

## Systems / Windows / Game / RE / MCP Questions
- Target Windows/OS versions & arch (`Windows 10 21H2+`, `Windows 11 22H2+/24H2`, `x64`/`ARM64`, cross-platform).
- Runtime/engine/game compatibility (`Unity`, `Unreal`, `Godot`, `WebView2`, `DX11/DX12/Vulkan`, browsers).
- RE toolchain (`Ghidra`, `IDA`, `Binary Ninja`, `WinDbg`, `x64dbg`, `Rizin`, `JADX`) and analysis goal.
- Safety/transport (`static-only` vs `isolated VM`, `stdio` vs `http`, read-only vs confirmation-gated writes).

Do not ask redundant questions whose answers already exist in the codebase. Once answered, execute immediately with minimal token overhead and strict comment hygiene.
