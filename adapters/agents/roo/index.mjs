import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class RooCodeAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'roo-code',
      name: 'Roo Code',
      vendor: 'Roo Code',
      priorityTier: 2,
      supportLevel: 'experimental',
      capabilities: { detect: true, version: false, globalSkills: true, workspaceSkills: true, rules: true, mcp: true, plugins: false, cliVerify: false },
      notes: 'Uses ~/.roo/skills/, .roo/skills/, .roo/rules/, and .roo/mcp.json.',
    });
  }

  getPaths(workspacePath = null) {
    const { home, appData } = getPlatformPaths();
    const globalRoot = path.join(home, '.roo');
    const vsCodeExtDir = path.join(appData, 'Code', 'User', 'globalStorage', 'rooveterinaryinc.roo-cline');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    return {
      globalRoot,
      vsCodeExtDir,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.roo', 'skills') : null,
      workspaceSkillsRel: '.roo/skills',
      globalMcpConfigPath: null,
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, '.roo', 'mcp.json') : null,
      globalRulesPath: null,
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, '.roo', 'rules') : null,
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
