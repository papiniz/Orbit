---
name: freeslop-mcp
description: Least-privilege MCP server engineering and auditing workflow by Papiniz covering JSON-RPC/stdio/HTTP hygiene, tool schemas, confirmation gates, path safety, token-efficient outputs, and multi-agent config validation. Triggered by /freeslop-mcp.
---

# freeslop-mcp (Papiniz)

Design, implement, or audit Model Context Protocol (MCP) servers and agent configurations with zero bloat and strict security.

## 1. Confirm Target (only if missing)
- Transport: `stdio` (local) vs `http` (remote/SSE).
- Target agents: Antigravity (`.agents/mcp_config.json` / `~/.gemini/config/mcp_config.json`), OpenCode, Kimi Code, Claude Code, Codex, Cursor.
- Mutating risk: read-only vs filesystem/shell/network/process write actions.

## 2. Architecture & Security Rules
- **Least privilege:** Expose small, single-purpose tools with strict JSON Schema validation (`type`, `required`, `additionalProperties: false`, tight bounds).
- **Explicit confirmation gate:** Any tool that writes files, executes commands, installs packages, alters configs, or accesses external state must require an explicit confirmation flag/consent path.
- **Path & command safety:** Resolve and confine file paths strictly inside allowed roots (reject `..`, symlinks escaping root, absolute bypasses). Never pass unescaped user input to shell strings—use argument arrays.
- **Secret hygiene:** Read credentials strictly from env vars/secure stores; never echo tokens, cookies, or keys in tool results or logs.
- **Protocol hygiene:** For `stdio` transport, write **only** valid JSON-RPC 2.0 frames to `stdout`; send diagnostics strictly to `stderr`. Handle timeouts, cancellations, and structured errors cleanly.
- **Zero-dependency preference:** Reuse existing repo runtime (`node`/Python stdlib/Go stdlib) unless a dependency earns its cost.

## 3. Token-Efficient Tool Outputs
- Return compact, structured JSON or filtered summaries—never dump entire multi-MB files, unfiltered logs, or full disassembly into context.
- Support pagination (`limit`, `offset`, `cursor`) and targeted filtering (`query`, `fields`, `maxBytes`).
- Strip decorative formatting and redundant explanations from payloads.

## 4. Verification Checklist
- Validate `tools/list` schema completeness and exact JSON-RPC error codes.
- Test path traversal, oversized inputs, missing env vars, malformed JSON, and unconfirmed mutating calls.
- Verify MCP config syntax and preserve backups before modifying any agent's `mcp_config.json`.
- End with a short factual report: tools exposed, permissions/gates, tests executed, and agent compatibility notes.
