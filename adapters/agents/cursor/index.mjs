import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';

export class CursorAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'cursor',
      name: 'Cursor',
      vendor: 'Anysphere',
      priorityTier: 2,
      supportLevel: 'partially-supported',
      capabilities: { detect: true, version: false, globalSkills: true, workspaceSkills: true, rules: true, mcp: true, plugins: false, cliVerify: false },
      notes: 'Supports ~/.cursor/skills/, .cursor/rules/, and .cursor/mcp.json / ~/.cursor/mcp.json.',
    });
  }

  getPaths(workspacePath = null) {
    const { home, programsDir } = getPlatformPaths();
    const globalRoot = path.join(home, '.cursor');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;
    return {
      globalRoot,
      idePath: path.join(programsDir, 'cursor'),
      globalSkillsDir: path.join(globalRoot, 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.cursor', 'skills') : null,
      workspaceSkillsRel: '.cursor/skills',
      globalMcpConfigPath: path.join(globalRoot, 'mcp.json'),
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, '.cursor', 'mcp.json') : null,
      globalRulesPath: null,
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, '.cursor', 'rules') : null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    const cli = findExecutable(process.platform === 'win32' ? ['cursor.cmd', 'cursor'] : ['cursor']);
    const detected = Boolean(cli || fs.existsSync(paths.globalRoot) || fs.existsSync(paths.idePath));
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version: null,
      installPath: cli || (fs.existsSync(paths.globalRoot) ? paths.globalRoot : null),
      supportLevel: this.supportLevel,
      capabilities: this.capabilities,
      paths,
      installedSkillsCount: listInstalledSkillsInDir(paths.globalSkillsDir).length,
      notes: this.notes,
    };
  }
}
