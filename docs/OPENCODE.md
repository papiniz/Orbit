# OpenCode Integration

- **Global skills**: `~/.config/opencode/skills/`
- **Project skills**: `<workspace>/.opencode/skills/`
- **MCP config**: `~/.config/opencode/opencode.json` (and project `opencode.json`) using official `mcp.servers` schema (`type: "local"` with command array, or `type: "remote"` with URL).
- Existing unrelated config keys (such as `theme` or `$schema`) are preserved via backup + atomic write + validation.
- Note: `.jsonc` files with comments are intentionally skipped during automated MCP reads/writes to prevent stripping user comments.
