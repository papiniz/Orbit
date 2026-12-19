import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, runVersionCommand, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class ClaudeCodeAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'claude',
      name: 'Claude Code',
      vendor: 'Anthropic',
      priorityTier: 1,
      supportLevel: 'fully-supported',
      capabilities: {
        detect: true,
        version: true,
        globalSkills: true,
        workspaceSkills: true,
        rules: true,
        mcp: true,
        plugins: true,
        cliVerify: false,
      },
      notes: 'Uses ~/.claude/skills/ (global), .claude/skills/ (workspace), ~/.claude.json or .mcp.json for MCP, and CLAUDE.md for rules.',
    });
  }

  getPaths(workspacePath = null) {
    const { home } = getPlatformPaths();
    const globalRoot = path.join(home, '.claude');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    const upperMd = path.join(globalRoot, 'CLAUDE.MD');
    const lowerMd = path.join(globalRoot, 'CLAUDE.md');

    return {
      globalRoot,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.claude', 'skills') : null,
      workspaceSkillsRel: '.claude/skills',
      globalMcpConfigPath: path.join(home, '.claude.json'),
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, '.mcp.json') : null,
      globalRulesPath: fs.existsSync(upperMd) ? upperMd : lowerMd,
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, 'CLAUDE.md') : null,
      pluginsDir: path.join(globalRoot, 'plugins'),
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(process.platform === 'win32' ? ['claude.cmd', 'claude.exe', 'claude'] : ['claude']);
    const hasDir = fs.existsSync(paths.globalRoot);
    const detected = Boolean(cli || hasDir);
    const version = cli ? runVersionCommand(cli, ['--version']) : null;

    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version,
      installPath: cli || (hasDir ? paths.globalRoot : null),
      cliPath: cli,
      supportLevel: this.supportLevel,
      capabilities: { ...this.capabilities, cliVerify: Boolean(cli) },
      paths,
      installedSkillsCount: listInstalledSkillsInDir(paths.globalSkillsDir).length,
      configuredMcpCount: this.listConfiguredMcp({ scope: 'global' }).length,
      notes: this.notes,
    };
  }
}
