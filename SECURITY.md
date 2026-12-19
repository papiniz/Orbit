# Security Policy

## Scope

Orbit manages local AI agent configuration files, skill packages, and MCP server entries. Because external repositories and `SKILL.md` files are untrusted inputs, Orbit enforces:

- Canonical path validation and symlink escape rejection before copying or deleting files.
- Read-only static scanning for hardcoded secrets, prompt-injection patterns, and dangerous shell commands.
- SHA-256 verified backups, atomic writes, and rollback on failure.
- Explicit user confirmation gates on mutating tools in the ORBIT Core MCP Server (`userConfirmed: true`).
- Zero automatic execution of scripts downloaded from GitHub.
- Zero automatic mutation of TOML configurations (e.g., Codex `config.toml`) or comment-bearing `.jsonc` files.

## Reporting a Vulnerability

Please report security issues privately through GitHub Security Advisories on the repository rather than opening a public issue containing exploit details or secrets.
