import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { validatePluginManifest, createPluginContext } from '../../core/plugin_manager/sdk.mjs';

export async function runPluginHealthCheck({ manifest, packagePath, helpers = {} }) {
  const check = validatePluginManifest(manifest);
  if (!check.ok) {
    return { ok: false, errors: check.errors };
  }
  const entryPath = path.resolve(packagePath, manifest.entryPoint);
  if (!entryPath.startsWith(path.resolve(packagePath))) {
    return { ok: false, errors: ['Plugin entry point escapes package root'] };
  }
  const mod = await import(pathToFileURL(entryPath).href);
  const ctx = createPluginContext({ pluginId: manifest.id, permissions: manifest.permissions || [], helpers });
  if (typeof mod.healthCheck === 'function') {
    const res = await mod.healthCheck(ctx);
    return { ok: Boolean(res?.ok ?? true), details: res };
  }
  return { ok: true, details: { message: 'Loaded plugin module (no custom healthCheck hook)' } };
}
