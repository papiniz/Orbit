export const SEED_REPOSITORIES = [
  // User-provided initial sources
  { url: 'https://github.com/nextlevelbuilder/ui-ux-pro-max-skill', category: 'web-design', repoType: 'skill-repo', origin: 'user-seed' },
  { url: 'https://github.com/DeadInternetStudios/100x-engineer-skill', category: 'software-engineering', repoType: 'skill-repo', origin: 'user-seed' },
  { url: 'https://github.com/ciembor/agent-rules-books', category: 'software-engineering', repoType: 'rules-repo', origin: 'user-seed' },
  { url: 'https://github.com/borghei/Claude-Skills', category: 'software-engineering', repoType: 'skill-repo', origin: 'user-seed' },

  // UI/UX, Web Design & Frontend
  { url: 'https://github.com/anthropics/skills', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/vercel-labs/agent-skills', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/google-labs-code/stitch-skills', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/emilkowalski/skills', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/ibelick/ui-skills', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/jakubkrehel/make-interfaces-feel-better', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/Nutlope/hallmark', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/miqdadbadjuber/anti-slop', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/marvkr/better-design', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/shadcn-ui/ui', category: 'web-design', repoType: 'framework', origin: 'curated-seed' },
  { url: 'https://github.com/frankxai/awesome-design-agent-skills', category: 'web-design', repoType: 'awesome-list', origin: 'curated-seed' },
  { url: 'https://github.com/bergside/awesome-design-skills', category: 'web-design', repoType: 'awesome-list', origin: 'curated-seed' },
  { url: 'https://github.com/leonxlnx/taste-skill', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/garrytan/gstack', category: 'web-design', repoType: 'skill-repo', origin: 'curated-seed' },

  // Software Engineering & Coding
  { url: 'https://github.com/mattpocock/skills', category: 'software-engineering', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/addyosmani/agent-skills', category: 'software-engineering', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/VoltAgent/awesome-agent-skills', category: 'software-engineering', repoType: 'awesome-list', origin: 'curated-seed' },
  { url: 'https://github.com/Abdalkaderdev/awesome-coding-agent-skills', category: 'software-engineering', repoType: 'awesome-list', origin: 'curated-seed' },
  { url: 'https://github.com/YsYeoh/agent-skills-hub', category: 'software-engineering', repoType: 'awesome-list', origin: 'curated-seed' },
  { url: 'https://github.com/github/spec-kit', category: 'software-engineering', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/conorbronsdon/agent-skills', category: 'software-engineering', repoType: 'skill-repo', origin: 'curated-seed' },
  { url: 'https://github.com/graphify-labs/graphify', category: 'software-engineering', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/tirth8205/code-review-graph', category: 'software-engineering', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/DeusData/codebase-memory-mcp', category: 'software-engineering', repoType: 'mcp-server', origin: 'curated-seed' },
  { url: 'https://github.com/millionco/react-doctor', category: 'web-design', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/withastro/flue', category: 'software-engineering', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/badlogic/pi-mono', category: 'software-engineering', repoType: 'tool', origin: 'curated-seed' },

  // Game Development (properly distinguishing engines/MCP/tools vs skills)
  { url: 'https://github.com/isuzu-shiranui/UnityMCP', category: 'game-development', repoType: 'mcp-server', origin: 'curated-seed' },
  { url: 'https://github.com/CoplayDev/unity-mcp', category: 'game-development', repoType: 'mcp-server', origin: 'discovered' },
  { url: 'https://github.com/Coding-Solo/godot-mcp', category: 'game-development', repoType: 'mcp-server', origin: 'discovered' },
  { url: 'https://github.com/chongdashu/unreal-mcp', category: 'game-development', repoType: 'mcp-server', origin: 'discovered' },
  { url: 'https://github.com/Unity-Technologies', category: 'game-development', repoType: 'organization-docs', origin: 'curated-seed' },
  { url: 'https://github.com/godotengine', category: 'game-development', repoType: 'engine', origin: 'curated-seed' },
  { url: 'https://github.com/EpicGames', category: 'game-development', repoType: 'engine', origin: 'curated-seed' },

  // 3D Design, Blender & Graphics
  { url: 'https://github.com/ahujasid/blender-mcp', category: '3d-design', repoType: 'mcp-server', origin: 'discovered' },
  { url: 'https://github.com/polyhaven', category: '3d-design', repoType: 'organization-assets', origin: 'discovered' },

  // Research, Documentation & Productivity
  { url: 'https://github.com/Panniantong/Agent-Reach', category: 'research-productivity', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/searxng/searxng', category: 'research-productivity', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/Shubhamsaboo/awesome-llm-apps', category: 'research-productivity', repoType: 'awesome-list', origin: 'curated-seed' },
  { url: 'https://github.com/PaddlePaddle/PaddleOCR', category: 'research-productivity', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/iOfficeAI/OfficeCLI', category: 'research-productivity', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/ArchiveBox/ArchiveBox', category: 'research-productivity', repoType: 'tool', origin: 'curated-seed' },
  { url: 'https://github.com/changedetection/changedetection.io', category: 'research-productivity', repoType: 'tool', origin: 'curated-seed' },

  // Security & Reverse Engineering (reference included in workspace)
  { url: 'https://github.com/morluto/rea', category: 'security-re', repoType: 'mcp-and-skills', origin: 'workspace-reference' },
  { url: 'https://github.com/modelcontextprotocol/servers', category: 'mcp-ecosystem', repoType: 'mcp-server-collection', origin: 'discovered' },
];

export const DISCOVERY_TOPICS = [
  'agent skills',
  'AI coding skills',
  'frontend design skills',
  'UI UX agent',
  'engineering agent skills',
  'software architecture skills',
  'game development agent',
  'blender agent skills',
  'graphic design agent',
  'design system skills',
  'technical writing skills',
  'automation skills',
  'research agent skills',
  'productivity agent skills',
  'unity mcp',
  'godot mcp',
  'unreal mcp',
];
