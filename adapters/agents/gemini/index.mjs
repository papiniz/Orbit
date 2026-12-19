import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, runVersionCommand, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class GeminiCliAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'gemini-cli',
      name: 'Gemini CLI',
      vendor: 'Google',
      priorityTier: 2,
      supportLevel: 'partially-supported',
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
      notes: 'Uses ~/.gemini/skills/ (global), .gemini/skills/ (workspace), and ~/.gemini/settings.json for MCP.',
    });
  }

  getPaths(workspacePath = null) {
    const { home } = getPlatformPaths();
    const globalRoot = path.join(home, '.gemini');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    return {
      globalRoot,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.gemini', 'skills') : null,
      workspaceSkillsRel: '.gemini/skills',
      globalMcpConfigPath: path.join(globalRoot, 'settings.json'),
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, '.gemini', 'settings.json') : null,
      globalRulesPath: path.join(globalRoot, 'GEMINI.md'),
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, 'GEMINI.md') : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(process.platform === 'win32' ? ['gemini.cmd', 'gemini.exe', 'gemini'] : ['gemini']);
    const detected = Boolean(cli || fs.existsSync(paths.globalMcpConfigPath) || fs.existsSync(paths.globalSkillsDir));
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version: cli ? runVersionCommand(cli, ['--version']) : null,
      installPath: cli || (detected ? paths.globalRoot : null),
      supportLevel: this.supportLevel,
      capabilities: { ...this.capabilities, cliVerify: Boolean(cli) },
      paths,
      installedSkillsCount: listInstalledSkillsInDir(paths.globalSkillsDir).length,
      notes: this.notes,
    };
  }
}
