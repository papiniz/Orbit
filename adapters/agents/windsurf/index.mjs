import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class WindsurfAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'windsurf',
      name: 'Windsurf',
      vendor: 'Codeium / Windsurf',
      priorityTier: 2,
      supportLevel: 'partially-supported',
      capabilities: { detect: true, version: false, globalSkills: true, workspaceSkills: true, rules: true, mcp: true, plugins: false, cliVerify: false },
      notes: 'Uses ~/.codeium/windsurf/mcp_config.json, .windsurf/skills/, and .windsurf/rules/.',
    });
  }

  getPaths(workspacePath = null) {
    const { home } = getPlatformPaths();
    const globalRoot = path.join(home, '.codeium', 'windsurf');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    return {
      globalRoot,
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.windsurf', 'skills') : null,
      workspaceSkillsRel: '.windsurf/skills',
      globalMcpConfigPath: path.join(globalRoot, 'mcp_config.json'),
      workspaceMcpConfigPath: null,
      globalRulesPath: path.join(globalRoot, 'memories', 'global_rules.md'),
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, '.windsurf', 'rules') : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(['windsurf', 'windsurf.cmd']);
    const detected = Boolean(cli || fs.existsSync(paths.globalRoot));
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version: null,
      installPath: cli || (detected ? paths.globalRoot : null),
      supportLevel: this.supportLevel,
      capabilities: this.capabilities,
      paths,
      installedSkillsCount: listInstalledSkillsInDir(paths.globalSkillsDir).length,
      notes: this.notes,
    };
  }
}
