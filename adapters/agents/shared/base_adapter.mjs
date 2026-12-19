import fs from 'node:fs';
import path from 'node:path';
import { createBackup, restoreBackup, copyRecursive, sha256Directory } from '../../../core/backup_manager.mjs';
import { readJsonSafe, writeJsonAtomic, atomicWriteFile } from '../../../core/config_manager.mjs';
import { assertSafeSkillName, listInstalledSkillsInDir } from './helpers.mjs';

export class BaseAgentAdapter {
  constructor(meta) {
    this.id = meta.id;
    this.name = meta.name;
    this.vendor = meta.vendor || 'Community';
    this.priorityTier = meta.priorityTier ?? 3;
    this.supportLevel = meta.supportLevel || 'experimental';
    this.capabilities = {
      detect: false,
      version: false,
      globalSkills: false,
      workspaceSkills: false,
      rules: false,
      mcp: false,
      plugins: false,
      cliVerify: false,
      ...meta.capabilities,
    };
    this.notes = meta.notes || '';
  }

  getPaths(_workspacePath = null) {
    return {
      globalSkillsDir: null,
      workspaceSkillsDir: null,
      workspaceSkillsRel: null,
      globalMcpConfigPath: null,
      workspaceMcpConfigPath: null,
      globalRulesPath: null,
      workspaceRulesPath: null,
      pluginsDir: null,
    };
  }

  detect() {
    const paths = this.getPaths();
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      priorityTier: this.priorityTier,
      detected: false,
      version: null,
      installPath: null,
      supportLevel: this.supportLevel,
      capabilities: this.capabilities,
      paths,
      installedSkillsCount: 0,
      notes: this.notes,
    };
  }

  listInstalledSkills({ scope = 'global', workspacePath = null } = {}) {
    const paths = this.getPaths(workspacePath);
    const targetDir = scope === 'workspace' ? paths.workspaceSkillsDir : paths.globalSkillsDir;
    return listInstalledSkillsInDir(targetDir);
  }

  resolveSkillTargetDir(skillId, { scope = 'global', workspacePath = null } = {}) {
    const safeId = assertSafeSkillName(skillId);
    const paths = this.getPaths(workspacePath);
    if (scope === 'workspace') {
      if (!this.capabilities.workspaceSkills || !workspacePath || !paths.workspaceSkillsDir) {
        throw new Error(`${this.name} does not support workspace-level skill installation.`);
      }
      return path.join(paths.workspaceSkillsDir, safeId);
    }
    if (!this.capabilities.globalSkills || !paths.globalSkillsDir) {
      throw new Error(`${this.name} does not support global skill installation.`);
    }
    return path.join(paths.globalSkillsDir, safeId);
  }

  installSkill({ skillId, sourceDir, scope = 'global', workspacePath = null }) {
    if (!fs.existsSync(sourceDir) || !fs.existsSync(path.join(sourceDir, 'SKILL.md'))) {
      throw new Error(`Skill package missing SKILL.md: ${sourceDir}`);
    }
    const targetDir = this.resolveSkillTargetDir(skillId, { scope, workspacePath });
    const backup = createBackup({
      entityType: 'skill',
      entityId: skillId,
      agentId: this.id,
      targetPath: targetDir,
    });

    try {
      fs.mkdirSync(path.dirname(targetDir), { recursive: true });
      if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      copyRecursive(sourceDir, targetDir);
      const verification = this.verifySkill({ skillId, scope, workspacePath });
      if (!verification.ok) {
        throw new Error(`Skill verification failed: ${verification.reason}`);
      }
      return {
        ok: true,
        agentId: this.id,
        skillId,
        scope,
        targetPath: targetDir,
        backupId: backup.id,
        checksum: sha256Directory(targetDir),
        verification,
      };
    } catch (error) {
      try {
        restoreBackup(backup.id);
      } catch (rollbackErr) {
        throw new Error(`Install failed (${error.message}) and rollback failed (${rollbackErr.message})`);
      }
      throw error;
    }
  }

  updateSkill(params) {
    return this.installSkill(params);
  }

  removeSkill({ skillId, scope = 'global', workspacePath = null }) {
    const targetDir = this.resolveSkillTargetDir(skillId, { scope, workspacePath });
    if (!fs.existsSync(targetDir)) {
      return { ok: true, agentId: this.id, skillId, scope, targetPath: targetDir, removed: false, backupId: null };
    }
    const backup = createBackup({
      entityType: 'skill',
      entityId: skillId,
      agentId: this.id,
      targetPath: targetDir,
    });
    fs.rmSync(targetDir, { recursive: true, force: true });
    return { ok: true, agentId: this.id, skillId, scope, targetPath: targetDir, removed: true, backupId: backup.id };
  }

  verifySkill({ skillId, scope = 'global', workspacePath = null }) {
    const targetDir = this.resolveSkillTargetDir(skillId, { scope, workspacePath });
    const skillMd = path.join(targetDir, 'SKILL.md');
    if (!fs.existsSync(targetDir)) {
      return { ok: false, reason: `Directory missing: ${targetDir}` };
    }
    if (!fs.existsSync(skillMd)) {
      return { ok: false, reason: `SKILL.md missing in ${targetDir}` };
    }
    const content = fs.readFileSync(skillMd, 'utf8');
    if (content.trim().length < 10) {
      return { ok: false, reason: 'SKILL.md is empty or truncated' };
    }
    return { ok: true, path: targetDir, bytes: Buffer.byteLength(content, 'utf8') };
  }

  installRule({ ruleId, content, scope = 'workspace', workspacePath = null }) {
    const safeId = assertSafeSkillName(ruleId);
    const paths = this.getPaths(workspacePath);
    const baseRulePath = scope === 'workspace' ? paths.workspaceRulesPath : paths.globalRulesPath;
    if (!this.capabilities.rules || !baseRulePath) {
      throw new Error(`${this.name} does not support automated ${scope} rule installation.`);
    }
    const targetPath = path.extname(baseRulePath)
      ? baseRulePath
      : path.join(baseRulePath, `${safeId}.md`);

    const backup = createBackup({
      entityType: 'rule',
      entityId: ruleId,
      agentId: this.id,
      targetPath,
    });

    try {
      if (path.extname(baseRulePath) && fs.existsSync(targetPath)) {
        const existing = fs.readFileSync(targetPath, 'utf8');
        const markerStart = `<!-- ORBIT:RULE:${safeId}:START -->`;
        const markerEnd = `<!-- ORBIT:RULE:${safeId}:END -->`;
        const block = `${markerStart}\n${content.trim()}\n${markerEnd}`;
        const regex = new RegExp(`${markerStart}[\\s\\S]*?${markerEnd}`, 'g');
        const next = regex.test(existing)
          ? existing.replace(regex, block)
          : `${existing.trimEnd()}\n\n${block}\n`;
        atomicWriteFile(targetPath, next, 'utf8');
      } else {
        atomicWriteFile(targetPath, `${content.trim()}\n`, 'utf8');
      }
      return { ok: true, agentId: this.id, ruleId, scope, targetPath, backupId: backup.id };
    } catch (error) {
      restoreBackup(backup.id);
      throw error;
    }
  }

  configureMcp({ serverId, serverConfig, scope = 'global', workspacePath = null }) {
    if (!this.capabilities.mcp) {
      throw new Error(`${this.name} does not support automated MCP configuration.`);
    }
    const paths = this.getPaths(workspacePath);
    const configPath = scope === 'workspace' ? paths.workspaceMcpConfigPath : paths.globalMcpConfigPath;
    if (!configPath) {
      throw new Error(`${this.name} does not expose a ${scope} MCP config file.`);
    }
    const backup = createBackup({
      entityType: 'mcp-config',
      entityId: serverId,
      agentId: this.id,
      targetPath: configPath,
    });
    try {
      const current = readJsonSafe(configPath, {}) || {};
      const next = this.mergeMcpConfig(current, serverId, serverConfig);
      writeJsonAtomic(configPath, next);
      const check = this.validateMcpConfig(configPath, serverId);
      if (!check.ok) throw new Error(check.reason);
      return { ok: true, agentId: this.id, serverId, scope, configPath, backupId: backup.id };
    } catch (error) {
      restoreBackup(backup.id);
      throw error;
    }
  }

  removeMcp({ serverId, scope = 'global', workspacePath = null }) {
    const paths = this.getPaths(workspacePath);
    const configPath = scope === 'workspace' ? paths.workspaceMcpConfigPath : paths.globalMcpConfigPath;
    if (!configPath || !fs.existsSync(configPath)) {
      return { ok: true, removed: false, configPath, backupId: null };
    }
    const backup = createBackup({
      entityType: 'mcp-config',
      entityId: serverId,
      agentId: this.id,
      targetPath: configPath,
    });
    try {
      const current = readJsonSafe(configPath, {}) || {};
      const next = this.deleteMcpConfigEntry(current, serverId);
      writeJsonAtomic(configPath, next);
      return { ok: true, removed: true, configPath, backupId: backup.id };
    } catch (error) {
      restoreBackup(backup.id);
      throw error;
    }
  }

  mergeMcpConfig(current, serverId, serverConfig) {
    const servers = { ...(current.mcpServers || {}) };
    if (serverConfig.transport === 'http' || serverConfig.transport === 'sse' || serverConfig.url) {
      servers[serverId] = { url: serverConfig.url, ...(serverConfig.env ? { env: serverConfig.env } : {}) };
    } else {
      servers[serverId] = {
        command: serverConfig.command,
        args: serverConfig.args || [],
        ...(serverConfig.env && Object.keys(serverConfig.env).length ? { env: serverConfig.env } : {}),
      };
    }
    return { ...current, mcpServers: servers };
  }

  deleteMcpConfigEntry(current, serverId) {
    if (!current.mcpServers) return current;
    const servers = { ...current.mcpServers };
    delete servers[serverId];
    return { ...current, mcpServers: servers };
  }

  validateMcpConfig(configPath, serverId) {
    const data = readJsonSafe(configPath, null);
    if (!data || typeof data !== 'object') {
      return { ok: false, reason: 'MCP config JSON is unreadable.' };
    }
    const container = data.mcpServers || data.mcp?.servers || data.servers || data.context_servers;
    if (!container || !(serverId in container)) {
      return { ok: false, reason: `Server ${serverId} missing after write.` };
    }
    return { ok: true, configPath };
  }

  listConfiguredMcp({ scope = 'global', workspacePath = null } = {}) {
    const paths = this.getPaths(workspacePath);
    const configPath = scope === 'workspace' ? paths.workspaceMcpConfigPath : paths.globalMcpConfigPath;
    if (!configPath || !fs.existsSync(configPath)) return [];
    try {
      const data = readJsonSafe(configPath, {});
      const container = data?.mcpServers || data?.mcp?.servers || data?.servers || data?.context_servers || {};
      return Object.entries(container).map(([id, cfg]) => ({ id, config: cfg, configPath }));
    } catch {
      return [];
    }
  }

  healthCheck(workspacePath = null) {
    const det = this.detect();
    const paths = this.getPaths(workspacePath);
    const checks = [];
    checks.push({ name: 'agent-detected', ok: det.detected, detail: det.detected ? (det.installPath || det.paths.globalSkillsDir) : 'Not detected on this machine' });
    if (paths.globalMcpConfigPath && fs.existsSync(paths.globalMcpConfigPath)) {
      try {
        readJsonSafe(paths.globalMcpConfigPath, {});
        checks.push({ name: 'global-mcp-json-valid', ok: true, detail: paths.globalMcpConfigPath });
      } catch (e) {
        checks.push({ name: 'global-mcp-json-valid', ok: false, detail: e.message });
      }
    }
    if (paths.globalSkillsDir) {
      checks.push({ name: 'global-skills-dir', ok: fs.existsSync(paths.globalSkillsDir), detail: paths.globalSkillsDir });
    }
    return {
      agentId: this.id,
      ok: checks.every((c) => c.ok),
      checks,
      checkedAt: new Date().toISOString(),
    };
  }
}
