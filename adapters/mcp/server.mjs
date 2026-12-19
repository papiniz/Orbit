import readline from 'node:readline';
import { detectAllAgents, getAgentStatus, runCompatibilityCheck } from '../../core/agent_manager/manager.mjs';
import { indexSkillCatalog, listSkills, inspectSkill, installSkillToAgent } from '../../core/skill_manager/manager.mjs';
import { indexMcpCatalog, listMcpServers, inspectMcpServer, checkMcpHealth } from '../../core/mcp_manager/manager.mjs';
import { detectDependencies, getDependencyPlan } from '../../core/dependency_manager/manager.mjs';
import { scanProjectContext } from '../../intelligence/project_intelligence/index.mjs';
import { optimizeContextForTask } from '../../intelligence/context_optimizer/index.mjs';

export const ORBIT_MCP_TOOLS = [
  { name: 'discover_agents', description: 'Detect installed AI agents and their paths on this computer.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_agent_capabilities', description: 'Return verified capabilities and paths for a specific agent adapter.', inputSchema: { type: 'object', properties: { agentId: { type: 'string' }, workspacePath: { type: 'string' } }, required: ['agentId'] } },
  { name: 'search_skills', description: 'Search the ORBIT skill catalog by query, category, or agent.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' }, agentId: { type: 'string' } } } },
  { name: 'inspect_skill', description: 'Inspect a skill manifest, permissions, files, and SKILL.md content.', inputSchema: { type: 'object', properties: { skillId: { type: 'string' } }, required: ['skillId'] } },
  { name: 'install_skill', description: 'Install a skill to an agent. Mutating action: requires userConfirmed=true.', inputSchema: { type: 'object', properties: { skillId: { type: 'string' }, agentId: { type: 'string' }, scope: { type: 'string', enum: ['global', 'workspace'] }, workspacePath: { type: 'string' }, userConfirmed: { type: 'boolean' } }, required: ['skillId', 'agentId'] } },
  { name: 'update_skill', description: 'Update an installed skill to the catalog version. Requires userConfirmed=true.', inputSchema: { type: 'object', properties: { skillId: { type: 'string' }, agentId: { type: 'string' }, scope: { type: 'string', enum: ['global', 'workspace'] }, workspacePath: { type: 'string' }, userConfirmed: { type: 'boolean' } }, required: ['skillId', 'agentId'] } },
  { name: 'search_mcp_servers', description: 'Search ORBIT MCP catalog.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' }, agentId: { type: 'string' } } } },
  { name: 'inspect_mcp_server', description: 'Inspect an MCP server entry and dependency status.', inputSchema: { type: 'object', properties: { mcpId: { type: 'string' } }, required: ['mcpId'] } },
  { name: 'get_tool_dependencies', description: 'Check presence of required runtime dependencies.', inputSchema: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' } } } } },
  { name: 'check_environment', description: 'Inspect local development runtimes and installed dependencies.', inputSchema: { type: 'object', properties: {} } },
  { name: 'run_health_check', description: 'Run health checks on an agent adapter or MCP server.', inputSchema: { type: 'object', properties: { agentId: { type: 'string' }, mcpId: { type: 'string' } } } },
  { name: 'get_project_context', description: 'Scan a workspace directory (secret-safe) and summarize architecture.', inputSchema: { type: 'object', properties: { rootPath: { type: 'string' } }, required: ['rootPath'] } },
  { name: 'optimize_context', description: 'Select relevant skills, tools, and deduplicated context for a task description.', inputSchema: { type: 'object', properties: { task: { type: 'string' }, rootPath: { type: 'string' } }, required: ['task'] } },
  { name: 'inspect_compatibility', description: 'Return compatibility matrix details for an agent.', inputSchema: { type: 'object', properties: { agentId: { type: 'string' }, workspacePath: { type: 'string' } }, required: ['agentId'] } },
];

export async function handleMcpToolCall(name, args = {}) {
  switch (name) {
    case 'discover_agents':
      return detectAllAgents({ persist: true });
    case 'get_agent_capabilities':
      return getAgentStatus(args.agentId, args.workspacePath || null);
    case 'search_skills':
      indexSkillCatalog();
      return listSkills({ search: args.query || null, category: args.category || null, agentId: args.agentId || null });
    case 'inspect_skill':
      indexSkillCatalog();
      return inspectSkill(args.skillId);
    case 'install_skill':
    case 'update_skill':
      if (args.userConfirmed !== true) {
        return {
          requiresConfirmation: true,
          action: name,
          skillId: args.skillId,
          agentId: args.agentId,
          scope: args.scope || 'global',
          message: 'Mutating operation requires explicit user confirmation (pass userConfirmed: true after approval).',
        };
      }
      indexSkillCatalog();
      return installSkillToAgent({
        skillId: args.skillId,
        agentId: args.agentId,
        scope: args.scope || 'global',
        workspacePath: args.workspacePath || null,
      });
    case 'search_mcp_servers':
      indexMcpCatalog();
      return listMcpServers({ search: args.query || null, category: args.category || null, agentId: args.agentId || null });
    case 'inspect_mcp_server':
      indexMcpCatalog();
      return inspectMcpServer(args.mcpId);
    case 'get_tool_dependencies':
      return getDependencyPlan(args.ids || []);
    case 'check_environment':
      return detectDependencies({ persist: true });
    case 'run_health_check':
      if (args.mcpId) return checkMcpHealth(args.mcpId);
      if (args.agentId) return runCompatibilityCheck(args.agentId);
      return { agents: detectAllAgents({ persist: false }).filter((a) => a.detected).map((a) => runCompatibilityCheck(a.id)) };
    case 'get_project_context':
      return scanProjectContext(args.rootPath);
    case 'optimize_context':
      return optimizeContextForTask({ task: args.task, rootPath: args.rootPath || null });
    case 'inspect_compatibility':
      return runCompatibilityCheck(args.agentId, args.workspacePath || null);
    default:
      throw new Error(`Unknown ORBIT MCP tool: ${name}`);
  }
}

export async function handleJsonRpcRequest(msg) {
  const { id, method, params } = msg || {};
  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'orbit-core-mcp', version: '1.0.0' },
          capabilities: { tools: {} },
        },
      };
    }
    if (method === 'notifications/initialized') {
      return null;
    }
    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: ORBIT_MCP_TOOLS } };
    }
    if (method === 'tools/call') {
      const data = await handleMcpToolCall(params?.name, params?.arguments || {});
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        },
      };
    }
    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  } catch (error) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: error.message },
    };
  }
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`);
      return;
    }
    const resp = await handleJsonRpcRequest(parsed);
    if (resp) {
      process.stdout.write(`${JSON.stringify(resp)}\n`);
    }
  });
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('server.mjs')) {
  if (process.argv[1]?.includes('adapters') && process.argv[1]?.includes('mcp')) {
    startStdioServer();
  }
}
