---
name: security-guidance
description: Security review for Claude-generated code. Pattern-based warnings on edits, LLM-powered diff review on Stop, and an agentic commit reviewer that catches injection, XSS, SSRF, hardcoded secrets, and 25+ other vulnerability classes.
---

<!--
Copyright 2026 Anthropic, PBC
SPDX-License-Identifier: Apache-2.0
-->

# security-guidance

Security review for Claude-generated code. Three layers:

1. **Pattern warnings** — instant regex-based reminders on `Edit`/`Write` for ~37 known-dangerous patterns (`yaml.load`, `torch.load(weights_only=False)`, `pickle.load` on untrusted data, raw `innerHTML`, hardcoded secrets, etc.). Some of them check your ciphers against the [U.S. government's public announcement on December 2, 2026](https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF). Not affiliated with or endorsed by the U.S. government. Scripts and configuration files are checked too, for example for `curl -k`, SSH host key checks that are turned off and old TLS versions.
2. **LLM diff review** — when Claude finishes a turn, the plugin sends the diff to a fast LLM call (the newest Opus by default) and feeds high-severity findings back to Claude so it can fix them before you see the response.
3. **Agentic commit review** — on `git commit`, an SDK-driven reviewer reads related files (`Read`/`Grep`/`Glob`) to trace data flow across the codebase, catching multi-file vulnerabilities pattern matching misses (IDOR, auth bypass, cross-file SSRF).

On `git commit` the plugin also looks for live keys in the lines the commit adds: access keys and tokens of about 20 providers, each with a format of its own, and private keys without a passphrase. This runs on your machine, without a model and without credentials, and covers files that are never sent for review, such as `.env`. It reads up to 256 KB of a line, 1 MB of what is added to a file and 5 MB of a commit. Claude is told the file, the line and the kind of key, never the key. Where the plugin does not find the repository of a commit, for example after `cd /c/repo` in Git Bash on Windows or a `cd` in the middle of a compound command, that commit is not searched, and the push review looks for no keys.

Findings cover common web-vulnerability classes — injection, XSS, SSRF, hardcoded secrets, IDOR, auth bypass, unsafe deserialization, and path traversal among others.

The two model reviews read source code in most languages, templates, scripts, build files, infrastructure as code, YAML, JSON and TOML, web server configuration (`nginx.conf`, `.htaccess`, `web.config` and the like) and dependency lists (`requirements.txt`, `go.mod`, `pom.xml`). They leave out plain text, documents, lock files, generated and vendored code, other `.conf`, `.ini` and `.xml` files, and files that hold secrets by convention: `.env*`, `.npmrc`, `.netrc`, `.pgpass`, `credentials`, SSH private keys and the like. A template is left out when the file it stands for is: `.env.j2`, `env.j2`, `wg0.conf.erb`. YAML, JSON and TOML files are read whatever their name, `secrets.yml` included.

## Install

```
/plugin install security-guidance@claude-plugins-official
```

Marketplace ships enabled by default in Claude Code — no setup beyond having the CLI itself.

## Prerequisites

- Claude Code CLI ≥ v2.1.144
- Python 3.8+ on `PATH` (`python3`, `python`, or `py -3` — the plugin picks the first that works)
- Credentials for the LLM reviews: your Claude Code sign-in (a Claude apps gateway sign-in needs Claude Code 2.1.195 or later), an API key, or 3P provider config (see [Credentials](#credentials))

## Configuration

All configuration is via environment variables. None are required for default behavior.

### Selecting a model

By default both reviews run on the newest Claude Opus, and move to the next one when it is released — there is no model version to bump:

- The plugin asks your API endpoint (`GET /v1/models`) which Opus models it serves and uses the newest. The answer is cached for a day in the plugin's state directory.
- A diff review call that fails is retried on the newest Sonnet the endpoint lists.
- If the endpoint can't answer, the diff review uses `claude-opus-5-5` (retrying on `claude-sonnet-5-5`), and the agentic commit reviewer uses Claude Code's `opus` alias. When it does use the listed Opus, the agentic commit reviewer runs at medium effort unless you set `CLAUDE_CODE_EFFORT_LEVEL`.
- The agentic commit reviewer runs through your installed Claude Code. Every review in a session signed in to a Claude apps gateway with `/login` also does, and they use Claude Code's `opus` and `sonnet` aliases. On Bedrock, Vertex, and Foundry reviews use those aliases too, through the copy of Claude Code bundled with the Agent SDK, or `SG_AGENTIC_CLI_PATH` if set. On Windows the agentic commit reviewer runs through the bundled copy too, unless `SG_AGENTIC_CLI_PATH` is set. Where the Agent SDK has no bundled copy for Windows, those reviews run through `~\.local\bin\claude.exe`, or else a `claude.exe` on `PATH`; if there is neither, set `SG_AGENTIC_CLI_PATH`. If you set `ANTHROPIC_DEFAULT_OPUS_MODEL`, the agentic commit reviewer uses the `opus` alias so that setting applies. On a gateway that alias may name an older Opus than the newest one.
- The first session that can run a review, for which the plugin needs a sign-in (see [Credentials](#credentials)), installs the Agent SDK with `pip` into the plugin's data folder, `~/.claude/plugins/data/security-guidance-claude-plugins-official/` for an install from this marketplace (`~/.claude/security/` before 2.0.24 and on Claude Code before 2.1.78). If that fails, the plugin tries again after 10 minutes and doubles the wait after each failure, up to 4 hours (an hour if `pip` ran out of time, a day if it was killed). Once the cause is fixed, delete `agent-sdk-venv.failed`, `agent-sdk-venv.timeout` and `agent-sdk-venv.cooldown` in the folder it installs into, if they are there, to have it tried again in the next session.
- After an update from a version before 2.0.24 the Agent SDK is installed once more, into the new folder. Until that is done commits get the single-request review, also where it cannot be done because `pip` no longer works. Where every review needs the SDK (Bedrock, Vertex, Foundry and the other cloud providers, and sessions signed in to a Claude apps gateway), reviews use the old install meanwhile. The old install, `agent-sdk-venv` or `agent-sdk-libs` in `~/.claude/security/` (about 450 MB), is deleted at the start of a session once the new one works and is two weeks old. A Claude Code before 2.1.78 or an older version of the plugin on the same machine that still uses it then installs it again, and needs a working `pip` for that. Where the new one is not needed, because the reviews are off or cannot run for lack of a sign-in, or Python has the SDK itself, the old one stays and can be deleted by hand, and so can `old-sdk-venv` and `old-sdk-libs` there.

To pin a model, or to use a cheaper one:

```bash
# 1P / gateway: a canonical model id
SECURITY_REVIEW_MODEL=claude-opus-5-5

# Bedrock: use the inference-profile id
SECURITY_REVIEW_MODEL=us.anthropic.claude-opus-5-5

# Vertex / Foundry: the provider's model id
SECURITY_REVIEW_MODEL=claude-opus-5-5
```

`SECURITY_REVIEW_MODEL` controls the LLM diff review. `SG_AGENTIC_MODEL` (same syntax) controls the agentic commit reviewer.

### Credentials

The pattern warnings need no credentials. The LLM reviews (the diff review on Stop and the commit/push reviewer) use the first of these that applies:

- **A cloud provider (Bedrock, Vertex, Foundry, or Claude Platform on AWS)** — if Claude Code is configured for one, reviews run through Claude Code with that provider config.
- **Signed in to a Claude apps gateway (`/login`)** — Claude Code passes no sign-in to plugins on a gateway, so reviews run through your installed Claude Code, which uses its own stored sign-in. The plugin never reads that sign-in. As in Claude Code itself, this also applies when an API key is exported, on macOS and Linux, if Claude Code is where the native installer puts it and `SG_AGENTIC_CLI_PATH` is not set. Otherwise the key is used. Without a key, the plugin looks for Claude Code where the native installer puts it: `~/.local/bin/claude` on macOS and Linux, `~\.local\bin\claude.exe` on Windows. For any other install, set `SG_AGENTIC_CLI_PATH` to its full path.
- **`ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` in the environment** — used as is, against `ANTHROPIC_BASE_URL` if you set one. If `CLAUDE_CODE_USE_GATEWAY` is on and all three are set, only the token is used, as in Claude Code. With no base URL, the commit/push reviewer treats a claude.ai token (`sk-ant-oat`) the way it treats a sign-in, below.
- **Signed in to Claude Code (`/login`)** — Claude Code passes your sign-in to the plugin's hooks, and reviews use that account. The commit/push reviewer's Claude Code runs on that token alone and does not renew the login you have stored.

Claude Code does not pass your sign-in to plugins in a session started with `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`, `DISABLE_TELEMETRY`, or `DO_NOT_TRACK` set. If no credentials reach the plugin, for that or any other reason, and the plugin cannot review through a Claude apps gateway sign-in, the LLM reviews are skipped and only the pattern warnings and the search of commits for live keys run. The plugin tells you so when Claude edits a file in a git repo, at most once a week. Set `ENABLE_CODE_SECURITY_REVIEW=0` if that is what you want; it also hides the notice.

On the default API host, a claude.ai token (`sk-ant-oat`) that arrives as `ANTHROPIC_API_KEY`, for example from an `apiKeyHelper`, is sent as a bearer token. On hosts other than Claude Code, any other `ANTHROPIC_AUTH_TOKEN` is not used without a base URL, because it is meant for a gateway: set `ANTHROPIC_BASE_URL` to that gateway.

On Claude Platform on Google Cloud the LLM reviews do not run, also when an API key or token is set. Only the pattern warnings and the search of commits for live keys do, and the plugin tells you so, as above.

### Enabling/disabling layers

| Variable | Default | What it does |
|---|---|---|
| `SECURITY_GUIDANCE_DISABLE=1` | unset | Kill switch — disables the entire plugin |
| `ENABLE_PATTERN_RULES=0` | on | Disable layer 1 (regex pattern warnings) |
| `ENABLE_CODE_SECURITY_REVIEW=0` | on | Disable all LLM reviews (Stop hook + commit/push) |
| `ENABLE_STOP_REVIEW=0` | on | Disable only the Stop-hook diff review, keeping commit/push reviews. Useful for multi-agent / shared-worktree setups where another agent can move HEAD between a worker's turns |
| `ENABLE_COMMIT_REVIEW=0` | on | Disable layer 3 (agentic commit review) and the search for live keys |
| `ENABLE_KEY_SCAN=0` | on | Disable only the search for live keys in commits |
| `MAX_COMMIT_REVIEWS_PER_HOUR=<n>` | `20` | The most commit reviews, and separately the most push reviews, that one session runs in a rolling hour. A commit or push past the limit still goes through, without a review and without a message; a later push can still review the commit. A value that is not a whole number is ignored; `0` or less runs none. It counts reviews, not tokens or cost, and does not limit the Stop-hook diff review |
| `SECURITY_GUIDANCE_PERSIST_SESSIONS=1` | unset | Keep the reviewer's own Claude Code runs as session transcripts (see [Privacy and data handling](#privacy-and-data-handling)) |

### Hook output for other hosts

```bash
SECURITY_GUIDANCE_PORTABLE_OUTPUT=1   # default: detected
```

The hooks' JSON output carries two fields that only Claude Code reads (`metrics` and `rewakeSummary`), and the SessionStart hook prints a separate `{"async": ...}` line first. A host that validates hook output against a closed schema rejects them. In portable mode they are left out, so every hook prints one JSON object with only the standard fields (`decision`, `reason`, `systemMessage`, `hookSpecificOutput`), and the SessionStart hook runs to completion before the host continues. It turns on by itself when the host passes `PLUGIN_ROOT` and does not identify itself as Claude Code; set the variable to `1` or `0` to force it either way.

### 