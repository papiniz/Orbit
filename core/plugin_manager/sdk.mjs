export const ALLOWED_PLUGIN_PERMISSIONS = [
  'read:catalog',
  'read:agents',
  'read:workspace',
  'write:workspace-approved',
  'network:readonly',
  'ui:panel',
];

export function validatePluginManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, errors: ['Plugin manifest must be an object'] };
  }
  for (const field of ['id', 'name', 'version', 'description', 'license', 'entryPoint']) {
    if (!manifest[field] || typeof manifest[field] !== 'string') {
      errors.push(`Missing required plugin manifest field: ${field}`);
    }
  }
  if (manifest.id && !/^[a-z0-9][a-z0-9._-]{1,64}$/i.test(manifest.id)) {
    errors.push(`Invalid plugin id: ${manifest.id}`);
  }
  if (manifest.permissions !== undefined) {
    if (!Array.isArray(manifest.permissions)) {
      errors.push('permissions must be an array');
    } else {
      for (const perm of manifest.permissions) {
        if (!ALLOWED_PLUGIN_PERMISSIONS.includes(perm)) {
          errors.push(`Disallowed or unknown permission: ${perm}`);
        }
      }
    }
  }
  if (manifest.entryPoint && (manifest.entryPoint.includes('..') || manifest.entryPoint.startsWith('/'))) {
    errors.push(`Unsafe plugin entryPoint path: ${manifest.entryPoint}`);
  }
  return { ok: errors.length === 0, errors };
}

export function createPluginContext({ pluginId, permissions = [], helpers = {} }) {
  const granted = new Set(permissions);
  return Object.freeze({
    pluginId,
    hasPermission(perm) {
      return granted.has(perm);
    },
    api: Object.freeze({
      getCatalogSummary: () => {
        if (!granted.has('read:catalog')) throw new Error(`Plugin ${pluginId} lacks read:catalog permission`);
        return helpers.getCatalogSummary ? helpers.getCatalogSummary() : {};
      },
      getAgentsSummary: () => {
        if (!granted.has('read:agents')) throw new Error(`Plugin ${pluginId} lacks read:agents permission`);
        return helpers.getAgentsSummary ? helpers.getAgentsSummary() : [];
      },
    }),
  });
}
