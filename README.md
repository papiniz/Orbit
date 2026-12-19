# Orbit

Universal AI Agent Infrastructure & Capability Platform by **Papiniz**.

Orbit detects installed AI coding agents on your machine, manages real upstream `SKILL.md` packages across 14 categories, configures Model Context Protocol (MCP) servers with backups and rollback, and provides a clean single-file Windows WebView2 desktop app (`< 10 MB`).

## Highlights

- **Single-file Windows Desktop App (`Orbit.exe`)**: Frameless custom WebView2 window (`~9.9 MB`), rounded-white taskbar icon, splash screen, subtle Aurora background, embedded offline fonts (`Instrument Sans`, `Newsreader`, `Geist Mono`), dark/light theme (`OrbitWhite.png` / `OrbitBlack.png`), automatic OS language detection (`TR` / `EN`), and built-in safe uninstall.
- **20 Agent Adapters**: Priority support for Google Antigravity IDE, OpenCode, Kimi Code, Claude Code, and OpenAI Codex, plus Gemini CLI, Cursor, Windsurf, Cline, Roo Code, Continue, Aider, Qwen Code, GitHub Copilot, Kilo Code, Zed, Goose, Amp, Droid, and VS Code Agent.
- **Real Upstream Skills Only**: Zero invented skills. Sync scripts pull unmodified upstream `SKILL.md` packages, preserve `LICENSE` files and pinned commit SHA-1 hashes, deduplicate exact copies by SHA-256, and organize everything into 15 physical categories (8,614 unique skills indexed across web/UI, reverse engineering, Windows kernel/drivers, software engineering, 3D, game dev, and more).
- **MCP Ecosystem & ORBIT Core MCP Server**: 54 curated MCP server definitions plus a local stdio JSON-RPC 2.0 MCP server with explicit confirmation gates on mutating tools.
- **Safety First**: Backup + atomic write + SHA-256 integrity verification + automatic rollback on failure, path traversal guards, secret redaction, and read-only prompt-injection/script scanning.
- **Zero-dependency Node.js Core & CLI**: Runs on Node.js `>= 22.5.0` using built-in `node:sqlite`.

## Quick Start (From Source)

### Run the Desktop App (Go + WebView2)

Requirements: Windows 10/11 (Edge WebView2 Runtime), Go `>= 1.22`.

```powershell
cd packaging\go
go build -trimpath -ldflags="-H=windowsgui -s -w" -o ..\..\Orbit.exe .
cd ..\..
.\Orbit.exe
```

### Run CLI, Tests, and Web Dashboard (Node.js)

Requirements: Node.js `>= 22.5.0`.

```bash
node ./bin/orbit.mjs status
node ./bin/orbit.mjs agents
node ./bin/orbit.mjs doctor
npm test
npm run benchmark
npm start
```

### Sync Real Upstream Skills Locally

Third-party skill packages are intentionally excluded from this Git source repository so upstream licensing and repository size stay clean. Fetch them locally into `marketplace/skills/` with:

```bash
node ./scripts/sync_upstream_skills.mjs
node ./scripts/add_more_skills.mjs
node ./scripts/add_domain_skills.mjs
node ./scripts/organize_skills.mjs
```

### Uninstall

Run **Uninstall** inside **Settings** in the Orbit app, run `Uninstall.bat`, or execute `Orbit.exe --uninstall` (append `--remove-data` to also delete `%LOCALAPPDATA%\ORBIT`). Existing AI tool configurations are preserved by default.

## Documentation

- [Getting Started](docs/GETTING_STARTED.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Agent Compatibility](docs/AGENT_COMPATIBILITY.md)
- [Google Antigravity IDE](docs/ANTIGRAVITY.md)
- [OpenCode](docs/OPENCODE.md)
- [Kimi Code](docs/KIMI_CODE.md)
- [Security Architecture](SECURITY.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## License & Attribution

Orbit original code is licensed under the [MIT License](LICENSE) — Copyright (c) 2026 **Papiniz**.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for upstream skill repositories, embedded fonts, and Go dependency licenses.
