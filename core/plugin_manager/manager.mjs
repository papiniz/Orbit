import fs from 'node:fs';
import path from 'node:path';
import { openDatabase } from '../../database/db.mjs';
import { ORBIT_ROOT, getInstalledPluginsDir, ensureOrbitDirs } from '../paths.mjs';
import { readJsonSafe } from '../config_manager.mjs';
import { copyRecursive } from '../backup_manager.mjs';
import { validatePluginManifest } from './sdk.mjs';
import { runPluginHealthCheck } from '../../adapters/plugins/sandbox.mjs';
import { recordHistory } from '../skill_manager/manager.mjs';

const MARKETPLACE_PLUGINS_DIR = path.join(ORBIT_ROOT, 'marketplace', 'plugins');

export function indexPlugins() {
  if (!fs.existsSync(MARKETPLACE_PLUGINS_DIR)) return [];
  const db = openDatabase();
  const now = new Date().toISOString();
  const found = [];

  for (const entry of fs.readdirSync(MARKETPLACE_PLUGINS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgPath = path.join(MARKETPLACE_PLUGINS_DIR, entry.name);
    const manifestPath = path.join(pkgPath, 'plugin.json');
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = readJsonSafe(manifestPath, null);
    const valid = validatePluginManifest(manifest);
    if (!valid.ok) continue;

    db.prepare(`
      INSERT INTO plugins (
        id, name, version, publisher, description, license, plugin_kind,
        permissions_json, dependencies_json, entry_point, compatible_agents_json,
        config_schema_json, package_path, status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        version = excluded.version,
        publisher = excluded.publisher,
        description = excluded.description,
        license = excluded.license,
        permissions_json = excluded.permissions_json,
        dependencies_json = excluded.dependencies_json,
        entry_point = excluded.entry_point,
        compatible_agents_json = excluded.compatible_agents_json,
        package_path = excluded.package_path,
        updated_at = excluded.updated_at
    `).run(
      manifest.id,
      manifest.name,
      manifest.version,
      manifest.publisher || 'ORBIT',
      manifest.description,
      manifest.license,
      manifest.kind || 'orbit-plugin',
      JSON.stringify(manifest.permissions || []),
      JSON.stringify(manifest.dependencies || []),
      manifest.entryPoint,
      JSON.stringify(manifest.compatibleAgents || ['orbit']),
      JSON.stringify(manifest.configSchema || {}),
      pkgPath,
      now
    );
    found.push(manifest.id);
  }
  return found;
}

function hydratePlugin(row) {
  return {
    id: row.id,
    name: row.name,
    version: row.version,
    publisher: row.publisher,
    description: row.description,
    license: row.license,
    pluginKind: row.plugin_kind,
    permissions: JSON.parse(row.permissions_json || '[]'),
    dependencies: JSON.parse(row.dependencies_json || '[]'),
    entryPoint: row.entry_point,
    compatibleAgents: JSON.parse(row.compatible_agents_json || '[]'),
    configSchema: JSON.parse(row.config_schema_json || '{}'),
    configValues: JSON.parse(row.config_values_json || '{}'),
    packagePath: row.package_path,
    enabled: Boolean(row.enabled),
    installed: Boolean(row.installed),
    status: row.status,
    healthStatus: row.health_status,
    installedAt: row.installed_at,
    updatedAt: row.updated_at,
  };
}

export function listPlugins() {
  const db = openDatabase();
  return db.prepare('SELECT * FROM plugins ORDER BY installed DESC, name ASC').all().map(hydratePlugin);
}

export function installPlugin(pluginId) {
  ensureOrbitDirs();
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM plugins WHERE id = ?').get(pluginId);
  if (!row) throw new Error(`Plugin not found: ${pluginId}`);
  const manifest = readJsonSafe(path.join(row.package_path, 'plugin.json'));
  const validation = validatePluginManifest(manifest);
  if (!validation.ok) throw new Error(`Invalid plugin manifest: ${validation.errors.join('; ')}`);

  const targetDir = path.join(getInstalledPluginsDir(), pluginId);
  if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
  copyRecursive(row.package_path, targetDir);

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE plugins SET installed = 1, enabled = 1, status = 'installed', package_path = ?, installed_at = ?, updated_at = ?
    WHERE id = ?
  `).run(targetDir, now, now, pluginId);
  recordHistory('install', 'plugin', pluginId, 'orbit', 'global', targetDir, null, 'success', { version: manifest.version });
  return { ok: true, pluginId, targetDir, enabled: true };
}

export function setPluginEnabled(pluginId, enabled) {
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM plugins WHERE id = ?').get(pluginId);
  if (!row || !row.installed) throw new Error(`Plugin not installed: ${pluginId}`);
  db.prepare('UPDATE plugins SET enabled = ?, status = ?, updated_at = ? WHERE id = ?').run(
    enabled ? 1 : 0,
    enabled ? 'installed' : 'disabled',
    new Date().toISOString(),
    pluginId
  );
  return { ok: true, pluginId, enabled: Boolean(enabled) };
}

export function removePlugin(pluginId) {
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM plugins WHERE id = ?').get(pluginId);
  if (!row) throw new Error(`Plugin not found: ${pluginId}`);
  const targetDir = path.join(getInstalledPluginsDir(), pluginId);
  if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
  const srcPath = path.join(MARKETPLACE_PLUGINS_DIR, pluginId);
  db.prepare("UPDATE plugins SET installed = 0, enabled = 0, status = 'available', package_path = ?, updated_at = ? WHERE id = ?").run(
    fs.existsSync(srcPath) ? srcPath : row.package_path,
    new Date().toISOString(),
    pluginId
  );
  recordHistory('remove', 'plugin', pluginId, 'orbit', 'global', targetDir, null, 'success');
  return { ok: true, pluginId, removed: true };
}

export async function checkPluginHealth(pluginId) {
  const db = openDatabase();
  const row = db.prepare('SELECT * FROM plugins WHERE id = ?').get(pluginId);
  if (!row) throw new Error(`Plugin not found: ${pluginId}`);
  const manifest = readJsonSafe(path.join(row.package_path, 'plugin.json'));
  const result = await runPluginHealthCheck({ manifest, packagePath: row.package_path });
  db.prepare('UPDATE plugins SET health_status = ? WHERE id = ?').run(result.ok ? 'healthy' : 'error', pluginId);
  return result;
}
