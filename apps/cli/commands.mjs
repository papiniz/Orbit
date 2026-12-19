import fs from 'node:fs';
import path from 'node:path';
import { openDatabase, getSchemaVersion } from '../../database/db.mjs';
import { ensureOrbitDirs, getOrbitDataDir, getDatabasePath, ORBIT_ROOT } from '../../core/paths.mjs';
import { getSystemInfo } from '../../adapters/platforms/os_adapter.mjs';
import { detectAllAgents, getAgentStatus, runCompatibilityCheck } from '../../core/agent_manager/manager.mjs';
import { indexSkillCatalog, listSkills, inspectSkill, installSkillToAgent, installSkillMultiAgent, removeSkillFromAgent, listCollections } from '../../core/skill_manager/manager.mjs';
import { importSkillFromGitHubRepo } from '../../core/skill_manager/importer.mjs';
import { indexMcpCatalog, listMcpServers, installMcpToAgent, removeMcpFromAgent, checkMcpHealth } from '../../core/mcp_manager/manager.mjs';
import { indexPlugins, listPlugins, installPlugin, setPluginEnabled, removePlugin, checkPluginHealth } from '../../core/plugin_manager/manager.mjs';
import { detectDependencies } from '../../core/dependency_manager/manager.mjs';
import { seedRepositoriesFromCatalog, listRepositories, getRepositoryStats } from '../../core/repository_engine/discovery.mjs';
import { scanDirectory } from '../../core/security_engine/scanner.mjs';
import { evaluateArtifactQuality } from '../../core/quality_engine/engine.mjs';
import { optimizeContextForTask, getTokenAnalyticsSummary } from '../../core/token_engine/engine.mjs';

export function bootstrapOrbit() {
  ensureOrbitDirs();
  openDatabase();
  seedRepositoriesFromCatalog();
  indexSkillCatalog();
  indexMcpCatalog();
  indexPlugins();
}

function parseFlags(args) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token.startsWith('--')) {
      const [k, inlineVal] = token.slice(2).split('=');
      if (inlineVal !== undefined) {
        flags[k] = inlineVal;
      } else if (args[i + 1] && !args[i + 1].startsWith('--')) {
        flags[k] = args[i + 1];
        i += 1;
      } else {
        flags[k] = true;
      }
    } else {
      positionals.push(token);
    }
  }
  return { flags, positionals };
}

function out(data, asJson = false) {
  if (asJson) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  if (typeof data === 'string') {
    console.log(data);
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

export async function runCli(argv) {
  const { flags, positionals } = parseFlags(argv);
  const cmd = positionals[0] || 'status';
  const sub = positionals[1] || '';
  const arg = positionals[2] || '';
  const asJson = Boolean(flags.json);

  if (cmd === 'help' || cmd === '--help' || flags.help) {
    console.log(`ORBIT — Universal AI Agent Infrastructure Platform

Usage:
  orbit [status|setup|doctor] [--json]
  orbit agents [detect|list|inspect <id>]
  orbit skills [list|search <q>|inspect <id>|install <skillId> --agent <ids> [--scope global|workspace] [--workspace <path>]|update <skillId> --agent <id>|remove <skillId> --agent <id>|import-github <url>]
  orbit collections
  orbit repos [list|stats]
  orbit mcp [list|search <q>|install <mcpId> --agent <id>|remove <mcpId> --agent <id>|health <mcpId>]
  orbit plugins [list|install <id>|update <id>|enable <id>|disable <id>|remove <id>|health <id>]
  orbit dependencies
  orbit security scan [path]
  orbit quality check <path>
  orbit context [stats|optimize <task> [--workspace <path>]]
  orbit update
  orbit uninstall
`);
    return 0;
  }

  bootstrapOrbit();

  switch (cmd) {
    case 'status': {
      const agents = detectAllAgents({ persist: true });
      const detected = agents.filter((a) => a.detected);
      const skills = listSkills();
      const mcp = listMcpServers();
      const plugins = listPlugins();
      const repoStats = getRepositoryStats();
      const summary = {
        name: 'ORBIT',
        version: '1.0.0',
        dataDir: getOrbitDataDir(),
        database: getDatabasePath(),
        schemaVersion: getSchemaVersion(),
        system: getSystemInfo(),
        agents: { total: agents.length, detected: detected.length, detectedIds: detected.map((a) => a.id) },
        skills: { catalogCount: skills.length, installedCount: skills.filter((s) => s.installed).length },
        mcp: { catalogCount: mcp.length, configuredCount: mcp.filter((m) => m.installed).length },
        plugins: { catalogCount: plugins.length, installedCount: plugins.filter((p) => p.installed).length },
        repositories: repoStats,
      };
      out(summary, asJson);
      return 0;
    }

    case 'setup': {
      const agents = detectAllAgents({ persist: true });
      const deps = detectDependencies({ persist: true });
      out({
        ok: true,
        message: 'ORBIT initialized safely without modifying external agent configurations.',
        dataDir: getOrbitDataDir(),
        detectedAgents: agents.filter((a) => a.detected).map((a) => ({ id: a.id, name: a.name, supportLevel: a.supportLevel })),
        detectedDependencies: deps.filter((d) => d.detected).map((d) => d.id),
      }, asJson);
      return 0;
    }

    case 'doctor': {
      const agents = detectAllAgents({ persist: true }).filter((a) => a.detected);
      const agentHealth = agents.map((a) => runCompatibilityCheck(a.id));
      const deps = detectDependencies({ persist: true });
      out({
        ok: agentHealth.every((h) => h.health.ok),
        system: getSystemInfo(),
        schemaVersion: getSchemaVersion(),
        agentHealth,
        missingDependencies: deps.filter((d) => !d.detected).map((d) => d.id),
        presentDependencies: deps.filter((d) => d.detected).map((d) => ({ id: d.id, version: d.version })),
      }, asJson);
      return 0;
    }

    case 'agents': {
      if (sub === 'inspect') {
        if (!arg) throw new Error('Usage: orbit agents inspect <agentId>');
        out(getAgentStatus(arg, flags.workspace || null), asJson);
        return 0;
      }
      const agents = detectAllAgents({ persist: true });
      if (asJson) {
        out(agents, true);
      } else {
        for (const a of agents) {
          console.log(`${a.detected ? '[DETECTED]' : '[  ----  ]'} ${a.id.padEnd(16)} ${a.name.padEnd(26)} ${a.supportLevel.padEnd(20)} ${a.version || ''}`);
        }
      }
      return 0;
    }

    case 'skills': {
      if (!sub || sub === 'list') {
        const list = listSkills({ category: flags.category || null, agentId: flags.agent || null });
        if (asJson) {
          out(list, true);
        } else {
          for (const s of list) {
            console.log(`${s.id.padEnd(26)} ${s.category.padEnd(22)} v${s.version}  ${s.installed ? '[INSTALLED]' : ''}`);
          }
        }
        return 0;
      }
      if (sub === 'search') {
        out(listSkills({ search: arg || '', category: flags.category || null, agentId: flags.agent || null }), asJson);
        return 0;
      }
      if (sub === 'inspect') {
        if (!arg) throw new Error('Usage: orbit skills inspect <skillId>');
        out(inspectSkill(arg), asJson);
        return 0;
      }
      if (sub === 'install' || sub === 'update') {
        if (!arg || !flags.agent) throw new Error('Usage: orbit skills install <skillId> --agent <id1,id2> [--scope global|workspace] [--workspace <path>]');
        const agentIds = String(flags.agent).split(',').map((x) => x.trim()).filter(Boolean);
        const scope = flags.scope || 'global';
        const res = agentIds.length === 1
          ? installSkillToAgent({ skillId: arg, agentId: agentIds[0], scope, workspacePath: flags.workspace || null })
          : installSkillMultiAgent({ skillId: arg, agentIds, scope, workspacePath: flags.workspace || null });
        out(res, asJson);
        return 0;
      }
      if (sub === 'remove') {
        if (!arg || !flags.agent) throw new Error('Usage: orbit skills remove <skillId> --agent <id> [--scope global|workspace] [--workspace <path>]');
        out(removeSkillFromAgent({ skillId: arg, agentId: flags.agent, scope: flags.scope || 'global', workspacePath: flags.workspace || null }), asJson);
        return 0;
      }
      if (sub === 'import-github') {
        if (!arg) throw new Error('Usage: orbit skills import-github <githubUrl> [--skill <name>] [--category <cat>] [--license <spdx>]');
        const res = importSkillFromGitHubRepo({
          repoUrl: arg,
          skillId: flags.skill || null,
          category: flags.category || 'general',
          license: flags.license || 'UNKNOWN',
        });
        indexSkillCatalog();
        out(res, asJson);
        return 0;
      }
      throw new Error(`Unknown skills subcommand: ${sub}`);
    }

    case 'collections': {
      out(listCollections(), asJson);
      return 0;
    }

    case 'repos': {
      if (sub === 'stats') {
        out(getRepositoryStats(), asJson);
        return 0;
      }
      out(listRepositories({ category: flags.category || null, search: flags.search || null }), asJson);
      return 0;
    }

    case 'mcp': {
      if (!sub || sub === 'list') {
        out(listMcpServers({ category: flags.category || null, agentId: flags.agent || null }), asJson);
        return 0;
      }
      if (sub === 'search') {
        out(listMcpServers({ search: arg || '', category: flags.category || null }), asJson);
        return 0;
      }
      if (sub === 'install') {
        if (!arg || !flags.agent) throw new Error('Usage: orbit mcp install <mcpId> --agent <id> [--scope global|workspace] [--workspace <path>]');
        out(installMcpToAgent({ mcpId: arg, agentId: flags.agent, scope: flags.scope || 'global', workspacePath: flags.workspace || null }), asJson);
        return 0;
      }
      if (sub === 'remove') {
        if (!arg || !flags.agent) throw new Error('Usage: orbit mcp remove <mcpId> --agent <id>');
        out(removeMcpFromAgent({ mcpId: arg, agentId: flags.agent, scope: flags.scope || 'global', workspacePath: flags.workspace || null }), asJson);
        return 0;
      }
      if (sub === 'health') {
        if (!arg) throw new Error('Usage: orbit mcp health <mcpId>');
        out(checkMcpHealth(arg), asJson);
        return 0;
      }
      throw new Error(`Unknown mcp subcommand: ${sub}`);
    }

    case 'plugins': {
      if (!sub || sub === 'list') { out(listPlugins(), asJson); return 0; }
      if (sub === 'install' || sub === 'update') { out(installPlugin(arg), asJson); return 0; }
      if (sub === 'enable') { out(setPluginEnabled(arg, true), asJson); return 0; }
      if (sub === 'disable') { out(setPluginEnabled(arg, false), asJson); return 0; }
      if (sub === 'remove') { out(removePlugin(arg), asJson); return 0; }
      if (sub === 'health') { out(await checkPluginHealth(arg), asJson); return 0; }
      throw new Error(`Unknown plugins subcommand: ${sub}`);
    }

    case 'dependencies': {
      out(detectDependencies({ persist: true }), asJson);
      return 0;
    }

    case 'security': {
      if (sub === 'scan') {
        const target = path.resolve(arg || ORBIT_ROOT);
        out(scanDirectory(target, { entityType: 'manual-scan', entityId: path.basename(target), persist: true }), asJson);
        return 0;
      }
      throw new Error('Usage: orbit security scan [path]');
    }

    case 'quality': {
      if (sub === 'check') {
        if (!arg) throw new Error('Usage: orbit quality check <file>');
        const target = path.resolve(arg);
        if (!fs.existsSync(target)) throw new Error(`File not found: ${target}`);
        const content = fs.readFileSync(target, 'utf8');
        const type = /\.(html|css|jsx|tsx)$/i.test(target) ? 'web-design' : 'code';
        out(evaluateArtifactQuality(content, { type }), asJson);
        return 0;
      }
      throw new Error('Usage: orbit quality check <file>');
    }

    case 'context': {
      if (sub === 'optimize') {
        const task = positionals.slice(2).join(' ') || 'web frontend dashboard design';
        out(optimizeContextForTask({ task, rootPath: flags.workspace || null }), asJson);
        return 0;
      }
      out(getTokenAnalyticsSummary(), asJson);
      return 0;
    }

    case 'update': {
      bootstrapOrbit();
      out({ ok: true, message: 'Local ORBIT catalogs (repositories, skills, MCP, plugins) re-indexed. Use git pull or installer for application binaries.' }, asJson);
      return 0;
    }

    case 'uninstall': {
      out({
        ok: true,
        requiresConfirmation: true,
        dataDir: getOrbitDataDir(),
        message: 'To uninstall cleanly on Windows, run: pwsh -File ./packaging/uninstall.ps1. Existing agent configurations are never deleted without explicit backup restoration.',
      }, asJson);
      return 0;
    }

    default:
      throw new Error(`Unknown command: ${cmd}. Run "orbit help" for usage.`);
  }
}
