async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}`);
  }
  return data;
}

export const api = {
  overview: () => request('/api/overview'),
  agents: () => request('/api/agents'),
  agentCheck: (id, workspacePath) => request(`/api/agents/${encodeURIComponent(id)}/check`, { method: 'POST', body: JSON.stringify({ workspacePath }) }),
  skills: (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/api/skills${query ? `?${query}` : ''}`);
  },
  skillDetail: (id) => request(`/api/skills/${encodeURIComponent(id)}`),
  installSkill: (payload) => request('/api/skills/install', { method: 'POST', body: JSON.stringify(payload) }),
  removeSkill: (payload) => request('/api/skills/remove', { method: 'POST', body: JSON.stringify(payload) }),
  collections: () => request('/api/collections'),
  installCollection: (payload) => request('/api/collections/install', { method: 'POST', body: JSON.stringify(payload) }),
  plugins: (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/api/plugins${query ? `?${query}` : ''}`);
  },
  installPlugin: (pluginId) => request('/api/plugins/install', { method: 'POST', body: JSON.stringify({ pluginId }) }),
  removePlugin: (pluginId) => request('/api/plugins/remove', { method: 'POST', body: JSON.stringify({ pluginId }) }),
  pluginDetail: (id) => request(`/api/plugins/${encodeURIComponent(id)}`),
  appstore: (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/api/appstore${query ? `?${query}` : ''}`);
  },
  openAppUrl: (url) => request('/api/appstore/open', { method: 'POST', body: JSON.stringify({ url }) }),
  wingetInstall: (wingetId) => request('/api/appstore/winget', { method: 'POST', body: JSON.stringify({ wingetId }) }),
  doctor: () => request('/api/doctor'),
  exportProfile: () => request('/api/profile/export'),
  importProfile: (payload) => request('/api/profile/import', { method: 'POST', body: JSON.stringify(payload) }),
  search: (q) => request(`/api/search?q=${encodeURIComponent(q)}`),
  likePrompt: (id) => request(`/api/prompts/${encodeURIComponent(id)}/like`, { method: 'POST', body: '{}' }),
  mcp: (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/api/mcp${query ? `?${query}` : ''}`);
  },
  installMcp: (payload) => request('/api/mcp/install', { method: 'POST', body: JSON.stringify(payload) }),
  removeMcp: (payload) => request('/api/mcp/remove', { method: 'POST', body: JSON.stringify(payload) }),
  mcpHealth: (id) => request(`/api/mcp/${encodeURIComponent(id)}/health`, { method: 'POST', body: '{}' }),
  security: () => request('/api/security'),
  blacklist: () => request('/api/security/blacklist'),
  runScan: (targetPath) => request('/api/security/scan', { method: 'POST', body: JSON.stringify({ targetPath }) }),
  restoreBackup: (backupId) => request('/api/backups/restore', { method: 'POST', body: JSON.stringify({ backupId }) }),
  prompts: (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)).toString();
    return request(`/api/prompts${query ? `?${query}` : ''}`);
  },
  addPrompt: (payload) => request('/api/prompts', { method: 'POST', body: JSON.stringify(payload) }),
  deletePrompt: (id) => request(`/api/prompts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  installStatus: () => request('/api/install/status'),
  startMarketplaceInstall: () => request('/api/install/marketplace', { method: 'POST', body: '{}' }),
  checkUpdates: () => request('/api/update/check'),
  applyUpdate: () => request('/api/update/apply', { method: 'POST', body: '{}' }),
  applyAppUpdate: () => request('/api/update/app', { method: 'POST', body: '{}' }),
  settings: () => request('/api/settings'),
  saveSettings: (settings) => request('/api/settings', { method: 'POST', body: JSON.stringify({ settings }) }),
  uninstall: (payload) => request('/api/uninstall', { method: 'POST', body: JSON.stringify(payload) }),
};
