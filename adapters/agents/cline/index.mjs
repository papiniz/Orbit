import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class ClineAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'cline',
      name: 'Cline',
      vendor: 'Cline',
      priorityTier: 2,
      supportLevel: 'experimental',
      capabilities: { detect: true, version: false, globalSkills: false, workspaceSkills: true, rules: true, mcp: false, plugins: false, cliVerify: false },
      notes: 'Supports workspace rules (.clinerules) and .cline/skills/. MCP config resides inside VS Code globalStorage (manual review recommended).',
    });
  }

  getPaths(workspacePath = null) {
    const { home, appData } = getPlatformPaths();
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    const vsCodeExtDir = path.join(appData, 'Code', 'User', 'globalStorage', 'saoudrizwan.claude-dev');
    return {
      globalRoot: path.join(home, '.cline'),
      vsCodeExtDir,
      globalSkillsDir: null,
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.cline', 'skills') : null,
      workspaceSkillsRel: '.cline/skills',
      globalMcpConfigPath: path.join(vsCodeExtDir, 'settings', 'cline_mcp_settings.json'),
      workspaceMcpConfigPath: null,
      globalRulesPath: null,
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, '.clinerules') : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const detected = fs.existsSync(paths.vsCodeExtDir) || fs.existsSync(paths.globalRoot);
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version: null,
      installPath: fs.existsSync(paths.vsCodeExtDir) ? paths.vsCodeExtDir : (fs.existsSync(paths.globalRoot) ? paths.globalRoot : null),
      supportLevel: this.supportLevel,
      capabilities: this.capabilities,
      paths,
      installedSkillsCount: 0,
      notes: this.notes,
    };
  }
}
