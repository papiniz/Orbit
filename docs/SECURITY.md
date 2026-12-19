# Security Architecture

- **Least privilege**: Plugin manifests are validated against `ALLOWED_PLUGIN_PERMISSIONS`.
- **Untrusted skill defense**: `SKILL.md` files are scanned for prompt-injection phrases, hidden Unicode bidi/zero-width chars, hardcoded secrets, symlink escapes, path traversal, and dangerous shell commands.
- **No blind execution**: ORBIT never runs scripts fetched from GitHub automatically.
- **Consent gates**: The ORBIT Core MCP Server refuses mutating `install_skill`/`update_skill` calls unless `userConfirmed: true` is explicitly passed.
- **Secret redaction**: Logs redact GitHub tokens, OpenAI/Anthropic keys, Google keys, AWS keys, and key/value credentials.
- **Atomic writes & rollback**: Backups store SHA-256 checksums checked before restoration.
