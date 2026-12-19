export async function healthCheck(ctx) {
  const canReadCatalog = ctx.hasPermission('read:catalog');
  const canReadAgents = ctx.hasPermission('read:agents');
  return {
    ok: canReadCatalog && canReadAgents,
    plugin: ctx.pluginId,
    permissionsVerified: { readCatalog: canReadCatalog, readAgents: canReadAgents },
    checkedAt: new Date().toISOString(),
  };
}
