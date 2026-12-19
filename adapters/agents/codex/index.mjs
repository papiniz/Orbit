import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, runVersionCommand, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class CodexAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'codex',
      name: 'OpenAI Codex',
      vendor: 'OpenAI',
      priorityTier: 1,
      supportLevel: 'partially-supported',
      capabilities: {
        detect: true,
        version: true,
        globalSkills: true,
        workspaceSkills: true,
        rules: true,
        mcp: false,
        plugins: false,
        cliVerify: false,
      },
      notes: 'Skills install to ~/.codex/skills/ and .agents/skills/. MCP uses TOML (~/.codex/config.toml); ORBIT does not auto-mutate TOML files to avoid corrupting user config.',
    });
  }

  getPaths(workspacePath = null) {
    const { home } = getPlatformPaths();
    const globalRoot = path.join(home, '.codex');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    return {
      globalRoot,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.agents', 'skills') : null,
      workspaceSkillsRel: '.agents/skills',
      globalMcpConfigPath: path.join(globalRoot, 'config.toml'),
      workspaceMcpConfigPath: null,
      globalRulesPath: path.join(globalRoot, 'AGENTS.md'),
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, 'AGENTS.md') : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(process.platform === 'win32' ? ['codex.cmd', 'codex.exe', 'codex'] : ['codex']);
    const hasDir = fs.existsSync(paths.globalRoot);
    const detected = Boolean(cli || hasDir);
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version: cli ? runVersionCommand(cli, ['--version']) : null,
      installPath: cli || (hasDir ? paths.globalRoot : null),
      cliPath: cli,
      supportLevel: this.supportLevel,
      capabilities: { ...this.capabilities, cliVerify: Boolean(cli) },
      paths,
      installedSkillsCount: listInstalledSkillsInDir(paths.globalSkillsDir).length,
      notes: this.notes,
    };
  }
}
