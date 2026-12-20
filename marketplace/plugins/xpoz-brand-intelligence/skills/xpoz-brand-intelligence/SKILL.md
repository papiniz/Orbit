---
name: xpoz-brand-intelligence
description: Brand intelligence analysis using XPOZ MCP social data. Includes 3 skills: brand-snapshot (sentiment, narratives, SWOT), brand-competition (share of voice, competitive positioning), and brand-influencers (influencer discovery, partnership opportunities). Analyzes real-time Twitter/X data for actionable brand insights.
---

# XPOZ Brand Intelligence

Brand intelligence analysis plugin using XPOZ MCP social data.

## Installation

```bash
# Add the XPOZ marketplace
/plugin marketplace add XPOZpublic/xpoz-claude-code-plugins

# Install the plugin
/plugin install xpoz-brand-intelligence@xpoz-marketplace
```

## Skills Included

| Skill | Command | Description |
|-------|---------|-------------|
| **Brand Snapshot** | `/brand-snapshot [BRAND]` | Deep-dive analysis with sentiment, narratives, SWOT, and influencers |
| **Brand Competition** | `/brand-competition [BRAND]` | Compare brand vs competitors: share of voice, sentiment, positioning |
| **Brand Influencers** | `/brand-influencers [BRAND]` | Discover influencers by tier, partnership opportunities, rising stars |

## Requirements

- XPOZ MCP account (free tier available at [xpoz.ai](https://xpoz.ai))
- API key configured in Claude Code

## Links

- **Repository**: https://github.com/XPOZpublic/xpoz-claude-code-plugins
- **Live Examples**: https://xpozpublic.github.io/xpoz-claude-code-plugins/
- **XPOZ Platform**: https://xpoz.ai
