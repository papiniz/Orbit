import fs from 'node:fs';
import path from 'node:path';
import { BaseAgentAdapter } from '../shared/base_adapter.mjs';
import { findExecutable, runVersionCommand, listInstalledSkillsInDir } from '../shared/helpers.mjs';
import { getPlatformPaths } from '../../platforms/os_adapter.mjs';
import { createBackup, restoreBackup, copyRecursive } from '../../../core/backup_manager.mjs';
import { readJsonSafe } from '../../../core/config_manager.mjs';

export class AntigravityAdapter extends BaseAgentAdapter {
  constructor() {
    super({
      id: 'antigravity',
      name: 'Google Antigravity IDE',
      vendor: 'Google',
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
      notes: 'Uses ~/.gemini/config/skills/ (global), .agents/skills/ (workspace), mcp_config.json, and plugins/<name>/plugin.json. IDE store plugins remain managed by Antigravity UI.',
    });
  }

  getPaths(workspacePath = null) {
    const { home, localAppData, appData, programsDir, platform } = getPlatformPaths();
    const globalRoot = path.join(home, '.gemini', 'config');
    const ideInstallPath = platform === 'windows'
      ? path.join(programsDir, 'Antigravity')
      : platform === 'macos'
        ? '/Applications/Antigravity.app'
        : path.join(home, '.local', 'share', 'antigravity');

    const ideDataPath = path.join(appData, 'Antigravity');
    const workspaceRoot = workspacePath ? path.resolve(workspacePath) : null;

    return {
      globalRoot,
      ideInstallPath,
      ideDataPath,
      localAppDataPath: path.join(localAppData, 'Antigravity'),
      globalSkillsDir: path.join(globalRoot, 'skills'),
      sharedAgentsSkillsDir: path.join(home, '.agents', 'skills'),
      workspaceSkillsDir: workspaceRoot ? path.join(workspaceRoot, '.agents', 'skills') : null,
      workspaceSkillsRel: '.agents/skills',
      globalMcpConfigPath: path.join(globalRoot, 'mcp_config.json'),
      workspaceMcpConfigPath: workspaceRoot ? path.join(workspaceRoot, '.agents', 'mcp_config.json') : null,
      globalRulesPath: path.join(globalRoot, 'gemini.md'),
      workspaceRulesPath: workspaceRoot ? path.join(workspaceRoot, '.agents', 'rules') : null,
      pluginsDir: path.join(globalRoot, 'plugins'),
      globalConfigJson: path.join(globalRoot, 'config.json'),
    };
  }

  detect() {
    const paths = this.getPaths();
    const agyCli = findExecutable(process.platform === 'win32' ? ['agy.cmd', 'agy.exe', 'agy'] : ['agy']);
    const hasIdeDir = fs.existsSync(paths.ideInstallPath);
    const hasGlobalConfig = fs.existsSync(paths.globalRoot);
    const hasAppData = fs.existsSync(paths.ideDataPath);
    const detected = Boolean(hasIdeDir || hasGlobalConfig || hasAppData || agyCli);

    let version = null;
    let versionSource = null;
    if (agyCli) {
      const cliVer = runVersionCommand(agyCli, ['--version']);
      if (cliVer) {
        version = cliVer;
        versionSource = 'agy-cli';
      }
    }
    if (!version && hasIdeDir) {
      const productJson = path.join(paths.ideInstallPath, 'resources', 'app', 'product.json');
      const versionFile = path.join(paths.ideInstallPath, 'version');
      if (fs.existsSync(productJson)) {
        try {
          const product = readJsonSafe(productJson, {});
          if (product?.version) {
            version = product.version;
            versionSource = 'product.json';
          }
        } catch { /* ignore */ }
      }
      if (!version && fs.existsSync(versionFile)) {
        const raw = fs.readFileSync(versionFile, 'utf8').trim();
        if (raw) {
          version = `${raw} (runtime)`;
          versionSource = 'install-version-file';
        }
      }
    }

    const installedGlobalSkills = listInstalledSkillsInDir(paths.globalSkillsDir);
    const plugins = this.listInstalledPlugins();
    const mcpServers = this.listConfiguredMcp({ scope: 'global' });

    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected,
      version,
      versionSource,
      installPath: hasIdeDir ? paths.ideInstallPath : (hasGlobalConfig ? paths.globalRoot : null),
      cliPath: agyCli,
      supportLevel: this.supportLevel,
      capabilities: {
        ...this.capabilities,
        cliVerify: Boolean(agyCli),
      },
      paths,
      installedSkillsCount: installedGlobalSkills.length,
      installedPluginsCount: plugins.length,
      configuredMcpCount: mcpServers.length,
      storeGuidance: 'Native Antigravity Marketplace/Store plugins should be installed directly from Antigravity Plugins Manager; ORBIT manages local skill packages, MCP entries, rules, and custom plugin bundles without overwriting store state.',
      notes: this.notes,
    };
  }

  listInstalledPlugins() {
    const paths = this.getPaths();
    if (!fs.existsSync(paths.pluginsDir)) return [];
    const results = [];
    for (const entry of fs.readdirSync(paths.pluginsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pluginDir = path.join(paths.pluginsDir, entry.name);
      const manifestPath = path.join(pluginDir, 'plugin.json');
      let meta = { name: entry.name };
      if (fs.existsSync(manifestPath)) {
        try { meta = { ...meta, ...readJsonSafe(manifestPath, {}) }; } catch { /* ignore */ }
      }
      results.push({ id: meta.name || entry.name, dirName: entry.name, path: pluginDir, manifest: meta });
    }
    return results;
  }

  installPluginBundle({ pluginId, sourceDir }) {
    const paths = this.getPaths();
    const manifestPath = path.join(sourceDir, 'plugin.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error('Antigravity plugin bundle must contain plugin.json');
    }
    const manifest = readJsonSafe(manifestPath, {});
    if (!manifest?.name) {
      throw new Error('Antigravity plugin.json missing required "name" field');
    }
    const targetDir = path.join(paths.pluginsDir, pluginId);
    const backup = createBackup({ entityType: 'plugin', entityId: pluginId, agentId: this.id, targetPath: targetDir });
    try {
      fs.mkdirSync(paths.pluginsDir, { recursive: true });
      if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
      copyRecursive(sourceDir, targetDir);
      return { ok: true, agentId: this.id, pluginId, targetPath: targetDir, backupId: backup.id };
    } catch (error) {
      restoreBackup(backup.id);
      throw error;
    }
  }

  healthCheck(workspacePath = null) {
    const base = super.healthCheck(workspacePath);
    const det = this.detect();
    base.checks.push({
      name: 'agy-cli-available',
      ok: Boolean(det.cliPath),
      optional: true,
      detail: det.cliPath || 'agy CLI not on PATH (optional — direct filesystem adapter active)',
    });
    base.checks.push({
      name: 'plugins-dir-accessible',
      ok: fs.existsSync(det.paths.pluginsDir),
      optional: true,
      detail: det.paths.pluginsDir,
    });
    base.ok = base.checks.filter((c) => !c.optional).every((c) => c.ok);
    return base;
  }
}
