# Google Antigravity IDE Integration

ORBIT's primary adapter targets Google Antigravity's verified customization paths:

- **Global skills**: `~/.gemini/config/skills/<skill-id>/SKILL.md`
- **Workspace skills**: `<workspace>/.agents/skills/<skill-id>/SKILL.md`
- **Global MCP config**: `~/.gemini/config/mcp_config.json`
- **Workspace MCP config**: `<workspace>/.agents/mcp_config.json`
- **Global plugins**: `~/.gemini/config/plugins/<plugin-id>/plugin.json`
- **Global rules**: `~/.gemini/config/gemini.md`
- **Workspace rules**: `<workspace>/.agents/rules/<rule-id>.md`
- **Optional CLI**: Detects `agy` on `PATH` if installed; otherwise operates directly and safely on the filesystem.

Native Antigravity Store plugins are intentionally left to Antigravity's Plugins Manager to prevent state conflicts.

## Dashboard One-Click Flow

Open **Antigravity IDE** in the ORBIT Dashboard:
1. Review detected status, version, global skills count, plugins, and MCP count.
2. Run **Run Compatibility Check**.
3. Choose **Global** or **Workspace** (with explicit workspace folder).
4. Click **Install to Antigravity** — ORBIT scans, backs up, copies, verifies, and logs the action with full rollback support in **Security**.
