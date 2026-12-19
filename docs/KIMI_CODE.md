# Kimi Code Integration

- **Global root**: `$KIMI_CODE_HOME` if set, otherwise `~/.kimi-code/`
- **Global skills**: `<globalRoot>/skills/<skill-id>/SKILL.md`
- **Project skills**: `<workspace>/.kimi-code/skills/<skill-id>/SKILL.md` (ORBIT notes `.agents/skills/` compatibility)
- **MCP config**: `<globalRoot>/mcp.json` and `<workspace>/.kimi-code/mcp.json`
- Detection distinguishes CLI (`kimi`), desktop app, combined (`cli+desktop`), and config-only states.
