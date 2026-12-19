# Architecture

ORBIT is organized around five core engines running on a zero-dependency Node.js ESM runtime with built-in SQLite (`node:sqlite`, WAL mode, versioned SQL migrations):

1. **Agent Compatibility Engine** (`adapters/agents/`, `core/agent_manager/`, `core/compatibility_engine/`): 20 modular adapters extending `BaseAgentAdapter`, extensible at runtime via `registerAgentAdapter()`.
2. **Skills Ecosystem** (`core/skill_manager/`, `core/repository_engine/`, `marketplace/skills/`, `marketplace/collections/`, `marketplace/repositories/`): Universal `manifest.json` + `SKILL.md` format, commit-pinned GitHub importer, heuristic vs human-verified evaluation separation, and preset collections.
3. **MCP & Tool Ecosystem** (`core/mcp_manager/`, `adapters/mcp/server.mjs`, `marketplace/mcp/catalog.json`): 54 real MCP server definitions, schema translation per agent (e.g., `mcpServers` for Antigravity/Claude/Kimi vs `mcp.servers` for OpenCode), health checks, and the local ORBIT Core MCP Server with consent gating.
4. **Plugin & Extension System** (`core/plugin_manager/`, `adapters/plugins/sandbox.mjs`, `marketplace/plugins/`): Least-privilege permission allowlist, manifest validation, enable/disable/remove lifecycle, and reference plugin `orbit-quality-guard`.
5. **Intelligence & Quality Engine** (`intelligence/`, `core/token_engine/`, `core/quality_engine/`): Task classifier, progressive-disclosure skill router, minimal tool router, secret-safe project scanner, chunk deduplicator, estimated token analytics (`chars/4`, clearly labeled), anti-slop quality checker, and design principles reference.

## Safety Guarantees

All filesystem mutations (`installSkill`, `removeSkill`, `installRule`, `configureMcp`, `installPluginBundle`) create a SHA-256 verified backup in `%LOCALAPPDATA%\ORBIT\backups\`, write JSON atomically via temp file + rename, verify the result, and roll back automatically on failure.
