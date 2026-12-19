import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, runVersionCommand, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class KimiCodeAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'kimi',
      name: 'Kimi Code',
      vendor: 'Moonshot AI',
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
      notes: 'Respects $KIMI_CODE_HOME (defaults to ~/.kimi-code). Distinguishes CLI and desktop app directories. Uses SKILL.md and mcp.json.',
    });
  }

  getPaths(workspacePath = null) {
    const { home, appData, localAppData, programsDir } = getPlatformPaths();
    const envHome = process.env.ORBIT_TEST_HOME ? null : process.env.KIMI_CODE_HOME;
    const globalRoot = envHome ? path.resolve(envHome) : path.join(home, '.kimi-code');
    const legacyRoot = path.join(home, '.kimi');
    const desktopAppPath = process.platform === 'win32'
      ? path.join(programsDir, 'Kimi')
      : process.platform === 'macos'
        ? '/Applications/Kimi.app'
        : path.join(localAppData, 'kimi');
    const desktopDataPath = path.join(appData, 'Kimi');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;

    return {
      globalRoot,
      legacyRoot,
      desktopAppPath,
      desktopDataPath,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.kimi-code', 'skills') : null,
      workspaceSkillsRel: '.kimi-code/skills',
      compatWorkspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.agents', 'skills') : null,
      globalMcpConfigPath: path.join(globalRoot, 'mcp.json'),
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, '.kimi-code', 'mcp.json') : null,
      globalRulesPath: path.join(globalRoot, 'AGENTS.md'),
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, 'AGENTS.md') : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(process.platform === 'win32' ? ['kimi.cmd', 'kimi.exe', 'kimi'] : ['kimi']);
    const hasGlobalRoot = fs.existsSync(paths.globalRoot);
    const hasLegacyRoot = fs.existsSync(paths.legacyRoot);
    const hasDesktop = fs.existsSync(paths.desktopAppPath) || fs.existsSync(paths.desktopDataPath);
    const detected = Boolean(cli || hasGlobalRoot || hasLegacyRoot || hasDesktop);
    const version = cli ? runVersionCommand(cli, ['--version']) : null;
    const variant = cli && hasDesktop ? 'cli+desktop' : cli ? 'cli' : hasDesktop ? 'desktop' : (hasGlobalRoot || hasLegacyRoot ? 'config-only' : 'none');

    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version,
      variant,
      installPath: cli || (hasDesktop ? paths.desktopAppPath : (hasGlobalRoot ? paths.globalRoot : null)),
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
