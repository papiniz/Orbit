# Agent Compatibility

Support levels reflect adapter capabilities and isolated test verification. Real end-to-end tests against live external agent UIs that are not installed locally are never fabricated.

| Agent | ID | Support Level | Global Skills | Workspace Skills | MCP Auto-Config | Plugins | Notes |
|---|---|---|---|---|---|---|---|
| Google Antigravity IDE | `antigravity` | Fully supported | `~/.gemini/config/skills/` | `.agents/skills/` | `~/.gemini/config/mcp_config.json` & `.agents/mcp_config.json` | `~/.gemini/config/plugins/` | Store plugins remain managed by Antigravity UI |
| OpenCode | `opencode` | Fully supported | `~/.config/opencode/skills/` | `.opencode/skills/` | `opencode.json` (`mcp.servers`) | No | Local/remote OpenCode v2 schema |
| Kimi Code | `kimi` | Fully supported | `~/.kimi-code/skills/` (or `$KIMI_CODE_HOME`) | `.kimi-code/skills/` | `mcp.json` | No | Distinguishes CLI vs desktop app |
| Claude Code | `claude` | Fully supported | `~/.claude/skills/` | `.claude/skills/` | `~/.claude.json` / `.mcp.json` | `~/.claude/plugins/` | Preserves existing JSON entries |
| OpenAI Codex | `codex` | Partially supported | `~/.codex/skills/` | `.agents/skills/` | No (TOML) | No | Does not auto-mutate `config.toml` |
| Gemini CLI | `gemini-cli` | Partially supported | `~/.gemini/skills/` | `.gemini/skills/` | `~/.gemini/settings.json` | No | — |
| Cursor | `cursor` | Partially supported | `~/.cursor/skills/` | `.cursor/skills/` | `mcp.json` | No | Workspace rules: `.cursor/rules/` |
| Windsurf | `windsurf` | Partially supported | `~/.codeium/windsurf/skills/` | `.windsurf/skills/` | `mcp_config.json` | No | — |
| Cline | `cline` | Experimental | No | `.cline/skills/` | No | No | Rules: `.clinerules` |
| Roo Code | `roo-code` | Experimental | `~/.roo/skills/` | `.roo/skills/` | `.roo/mcp.json` | No | — |
| Continue, Aider, Qwen Code, GitHub Copilot, Kilo Code, Zed, Goose, Amp, Droid, VS Code Agent | Various | Partially supported / Experimental | See `orbit agents` | See `orbit agents` | Agent-specific | No | Extensible via `registerAgentAdapter()` |
