import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from './shared/base_adapter.mjs';
import { findExecutable, listInstalledSkillsInDir } from './shared/helpers.mjs';
import { getPlatformPaths } from '../platforms/os_adapter.mjs';
import { AntigravityAdapter } from './antigravity/index.mjs';
import { OpenCodeAdapter } from './opencode/index.mjs';
import { KimiCodeAdapter } from './kimi/index.mjs';
import { ClaudeCodeAdapter } from './claude/index.mjs';
import { CodexAdapter } from './codex/index.mjs';
import { GeminiCliAdapter } from './gemini/index.mjs';
import { CursorAdapter } from './cursor/index.mjs';
import { WindsurfAdapter } from './windsurf/index.mjs';
import { ClineAdapter } from './cline/index.mjs';
import { RooCodeAdapter } from './roo/index.mjs';

class ConfigurableAgentAdapter extends BaseAgentAdapter {
  constructor(spec) {
    super({
      id: spec.id,
      name: spec.name,
      vendor: spec.vendor,
      priorityTier: spec.priorityTier ?? 3,
      supportLevel: spec.supportLevel ?? 'experimental',
      capabilities: {
        detect: true,
        version: false,
        globalSkills: Boolean(spec.globalSkillsSub),
        workspaceSkills: Boolean(spec.workspaceSkillsRel),
        rules: Boolean(spec.workspaceRulesRel),
        mcp: Boolean(spec.mcpJsonSub || spec.workspaceMcpRel),
        plugins: false,
        cliVerify: false,
      },
      notes: spec.notes || '',
    });
    this.spec = spec;
  }

  getPaths(workspacePath = null) {
    const { home, configHome, appData } = getPlatformPaths();
    const base = this.spec.useConfigHome ? configHome : (this.spec.useAppData ? appData : home);
    const globalRoot = this.spec.globalDirSub ? path.join(base, this.spec.globalDirSub) : null;
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;

    return {
      globalRoot,
      globalSkillsDir: this.spec.globalSkillsSub ? path.join(base, this.spec.globalSkillsSub) : null,
      workspaceSkillsDir: workspaceRoot && this.spec.workspaceSkillsRel ? path.join(workspaceRoot, this.spec.workspaceSkillsRel) : null,
      workspaceSkillsRel: this.spec.workspaceSkillsRel || null,
      globalMcpConfigPath: this.spec.mcpJsonSub ? path.join(base, this.spec.mcpJsonSub) : null,
      workspaceMcpConfigPath: workspaceRoot && this.spec.workspaceMcpRel ? path.join(workspaceRoot, this.spec.workspaceMcpRel) : null,
      globalRulesPath: null,
      workspaceRulesPath: workspaceRoot && this.spec.workspaceRulesRel ? path.join(workspaceRoot, this.spec.workspaceRulesRel) : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = this.spec.cliNames ? findExecutable(this.spec.cliNames) : null;
    const hasDir = paths.globalRoot ? fs.existsSync(paths.globalRoot) : false;
    const detected = Boolean(cli || hasDir);
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version: null,
      installPath: cli || (hasDir ? paths.globalRoot : null),
      supportLevel: this.supportLevel,
      capabilities: this.capabilities,
      paths,
      installedSkillsCount: paths.globalSkillsDir ? listInstalledSkillsInDir(paths.globalSkillsDir).length : 0,
      notes: this.notes,
    };
  }

  mergeMcpConfig(current, serverId, serverConfig) {
    const key = this.spec.mcpContainerKey || 'mcpServers';
    const existing = { ...(current[key] || {}) };
    existing[serverId] = serverConfig.url
      ? { url: serverConfig.url }
      : { command: serverConfig.command, args: serverConfig.args || [] };
    return { ...current, [key]: existing };
  }

  deleteMcpConfigEntry(current, serverId) {
    const key = this.spec.mcpContainerKey || 'mcpServers';
    if (!current[key]) return current;
    const copy = { ...current[key] };
    delete copy[serverId];
    return { ...current, [key]: copy };
  }
}

const EXTRA_AGENT_SPECS = [
  { id: 'continue', name: 'Continue', vendor: 'Continue.dev', globalDirSub: '.continue', globalSkillsSub: '.continue/skills', workspaceSkillsRel: '.continue/rules', workspaceRulesRel: '.continue/rules', cliNames: ['cn'], notes: 'Uses .continue/ directory.' },
  { id: 'aider', name: 'Aider', vendor: 'Aider', globalDirSub: '.aider', workspaceRulesRel: 'CONVENTIONS.md', cliNames: ['aider'], supportLevel: 'experimental', notes: 'No native SKILL.md discovery; supports conventions/rules.' },
  { id: 'qwen-code', name: 'Qwen Code', vendor: 'Alibaba Qwen', globalDirSub: '.qwen', globalSkillsSub: '.qwen/skills', workspaceSkillsRel: '.qwen/skills', mcpJsonSub: '.qwen/settings.json', cliNames: ['qwen'], supportLevel: 'partially-supported', notes: 'Uses ~/.qwen/skills/ and ~/.qwen/settings.json.' },
  { id: 'github-copilot', name: 'GitHub Copilot', vendor: 'GitHub', globalDirSub: '.copilot', globalSkillsSub: '.copilot/skills', workspaceSkillsRel: '.github/skills', workspaceRulesRel: '.github/copilot-instructions.md', supportLevel: 'partially-supported', notes: 'Supports .github/copilot-instructions.md and .github/skills/.' },
  { id: 'kilo-code', name: 'Kilo Code', vendor: 'Kilo', globalDirSub: '.kilo', globalSkillsSub: '.kilo/skills', workspaceSkillsRel: '.kilo/skills', workspaceMcpRel: '.kilo/mcp.json', supportLevel: 'experimental', notes: 'Uses ~/.kilo/ and .kilo/ workspace directory.' },
  { id: 'zed', name: 'Zed', vendor: 'Zed Industries', useConfigHome: true, globalDirSub: 'zed', mcpJsonSub: 'zed/settings.json', mcpContainerKey: 'context_servers', cliNames: ['zed'], supportLevel: 'experimental', notes: 'Uses context_servers in Zed settings.json; no native SKILL.md folder.' },
  { id: 'goose', name: 'Goose', vendor: 'Block', useConfigHome: true, globalDirSub: 'goose', globalSkillsSub: 'goose/skills', workspaceSkillsRel: '.agents/skills', cliNames: ['goose'], supportLevel: 'experimental', notes: 'Uses ~/.config/goose/ and .agents/skills/.' },
  { id: 'amp', name: 'Amp', vendor: 'Sourcegraph', useConfigHome: true, globalDirSub: 'amp', globalSkillsSub: 'amp/skills', workspaceSkillsRel: '.agents/skills', cliNames: ['amp'], supportLevel: 'experimental', notes: 'Uses ~/.config/amp/ and .agents/skills/.' },
  { id: 'droid', name: 'Droid', vendor: 'Factory', globalDirSub: '.factory', globalSkillsSub: '.factory/skills', workspaceSkillsRel: '.factory/skills', cliNames: ['droid'], supportLevel: 'experimental', notes: 'Uses ~/.factory/skills/.' },
  { id: 'vscode-agent', name: 'VS Code Agent (Shared)', vendor: 'Microsoft / Open Standard', useAppData: true, globalDirSub: 'Code', workspaceSkillsRel: '.agents/skills', workspaceMcpRel: '.vscode/mcp.json', mcpContainerKey: 'servers', cliNames: ['code.cmd', 'code'], supportLevel: 'partially-supported', notes: 'Uses standard .agents/skills/ and .vscode/mcp.json ("servers" key).' },
];

const adapters = new Map();

function initRegistry() {
  const coreAdapters = [
    new AntigravityAdapter(),
    new OpenCodeAdapter(),
    new KimiCodeAdapter(),
    new ClaudeCodeAdapter(),
    new CodexAdapter(),
    new GeminiCliAdapter(),
    new CursorAdapter(),
    new WindsurfAdapter(),
    new ClineAdapter(),
    new RooCodeAdapter(),
  ];
  for (const adapter of coreAdapters) {
    adapters.set(adapter.id, adapter);
  }
  for (const spec of EXTRA_AGENT_SPECS) {
    adapters.set(spec.id, new ConfigurableAgentAdapter(spec));
  }
}

initRegistry();

export function registerAgentAdapter(adapter) {
  if (!adapter || !adapter.id) {
    throw new Error('Adapter must define a unique id');
  }
  adapters.set(adapter.id, adapter);
  return adapter;
}

export function getAgentAdapter(id) {
  return adapters.get(id) || null;
}

export function listAgentAdapters() {
  return Array.from(adapters.values());
}
