# Troubleshooting

- **GitHub discovery rate-limited**: Unauthenticated GitHub REST API permits 60 requests/hour. Set `GITHUB_TOKEN` in your environment for extended live topic searches.
- **`orbit` command not found after Windows install**: Restart your terminal so the updated User `PATH` (`%LOCALAPPDATA%\ORBIT\bin`) takes effect, or run `node ./bin/orbit.mjs`.
- **Codex MCP refused**: Codex stores MCP config in TOML (`~/.codex/config.toml`). ORBIT intentionally avoids auto-mutating TOML files so existing configuration cannot be corrupted.
- **OpenCode `.jsonc` comments**: Use `opencode.json` for automated MCP merges, or add entries manually if using `.jsonc` comments.
- **Port 4177 busy**: Set `ORBIT_PORT=4180` before running `npm start` or `npm run desktop`.
