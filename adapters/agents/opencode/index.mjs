import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, runVersionCommand, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';
import { readJsonSafe } from '../../../core/config_manager.mjs';

export class OpenCodeAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'opencode',
      name: 'OpenCode',
      vendor: 'SST / Anomaly',
      priorityTier: 1,
      supportLevel: 'fully-supported',
      capabilities: {
        detect: true,
        version: true,
        globalSkills: true,
        workspaceSkills: true,
        rules: true,
        mcp: true,
        plugins: false,
        cliVerify: false,
      },
      notes: 'Uses ~/.config/opencode/skills/ (global), .opencode/skills/ (project), and opencode.json mcp.servers (local/remote format). Preserves existing config entries.',
    });
  }

  getPaths(workspacePath = null) {
    const { configHome, home } = getPlatformPaths();
    const globalRoot = path.join(configHome, 'opencode');
    const jsoncPath = path.join(globalRoot, 'opencode.jsonc');
    const jsonPath = path.join(globalRoot, 'opencode.json');
    const globalMcpConfigPath = fs.existsSync(jsonPath) ? jsonPath : (fs.existsSync(jsoncPath) ? jsoncPath : jsonPath);
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;

    return {
      globalRoot,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.opencode', 'skills') : null,
      workspaceSkillsRel: '.opencode/skills',
      globalMcpConfigPath,
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, 'opencode.json') : null,
      globalRulesPath: path.join(globalRoot, 'AGENTS.md'),
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, 'AGENTS.md') : null,
      compatGlobalDirs: [path.join(home, '.claude', 'skills'), path.join(home, '.agents', 'skills')],
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(process.platform === 'win32' ? ['opencode.cmd', 'opencode.exe', 'opencode'] : ['opencode']);
    const hasConfigDir = fs.existsSync(paths.globalRoot);
    const detected = Boolean(cli || hasConfigDir);
    const version = cli ? runVersionCommand(cli, ['--version']) : null;
    const installedSkills = listInstalledSkillsInDir(paths.globalSkillsDir);
    const mcpServers = this.listConfiguredMcp({ scope: 'global' });

    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version,
      installPath: cli || (hasConfigDir ? paths.globalRoot : null),
      cliPath: cli,
      supportLevel: this.supportLevel,
      capabilities: { ...this.capabilities, cliVerify: Boolean(cli) },
      paths,
      installedSkillsCount: installedSkills.length,
      configuredMcpCount: mcpServers.length,
      notes: this.notes,
    };
  }

  mergeMcpConfig(current, serverId, serverConfig) {
    const base = { ...current };
    if (!base.$schema) {
      base.$schema = 'https://opencode.ai/config.json';
    }
    const mcpSection = typeof base.mcp === 'object' && base.mcp ? { ...base.mcp } : {};
    const servers = typeof mcpSection.servers === 'object' && mcpSection.servers ? { ...mcpSection.servers } : {};

    if (serverConfig.transport === 'http' || serverConfig.transport === 'sse' || serverConfig.url) {
      servers[serverId] = {
        type: 'remote',
        url: serverConfig.url,
      };
    } else {
      const cmdArray = [serverConfig.command, ...(serverConfig.args || [])];
      servers[serverId] = {
        type: 'local',
        command: cmdArray,
        ...(serverConfig.env && Object.keys(serverConfig.env).length ? { environment: serverConfig.env } : {}),
      };
    }
    mcpSection.servers = servers;
    base.mcp = mcpSection;
    return base;
  }

  deleteMcpConfigEntry(current, serverId) {
    if (!current?.mcp?.servers) return current;
    const servers = { ...current.mcp.servers };
    delete servers[serverId];
    return { ...current, mcp: { ...current.mcp, servers } };
  }

  listConfiguredMcp({ scope = 'global', workspacePath = null } = {}) {
    const paths = this.getPaths(workspacePath);
    const configPath = scope === 'workspace' ? paths.workspaceMcpConfigPath : paths.globalMcpConfigPath;
    if (!configPath || !fs.existsSync(configPath) || configPath.endsWith('.jsonc')) return [];
    try {
      const data = readJsonSafe(configPath, {});
      const servers = data?.mcp?.servers || {};
      return Object.entries(servers).map(([id, cfg]) => ({ id, config: cfg, configPath }));
    } catch {
      return [];
    }
  }
}
