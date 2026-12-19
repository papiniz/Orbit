import os from 'node:os';
import path from 'node:path';
import { getHomeDir } from '../../core/paths.mjs';

export function getPlatformId() {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin') return 'macos';
  return 'linux';
}

export function getPlatformPaths() {
  const home = getHomeDir();
  const isTestHome = Boolean(process.env.ORBIT_TEST_HOME);
  const platform = getPlatformId();

  if (platform === 'windows') {
    const appData = isTestHome
      ? path.join(home, 'AppData', 'Roaming')
      : (process.env.APPDATA || path.join(home, 'AppData', 'Roaming'));
    const localAppData = isTestHome
      ? path.join(home, 'AppData', 'Local')
      : (process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'));
    const programsDir = path.join(localAppData, 'Programs');
    return { platform, home, appData, localAppData, programsDir, configHome: path.join(home, '.config') };
  }

  if (platform === 'macos') {
    const appSupport = path.join(home, 'Library', 'Application Support');
    const configHome = isTestHome
      ? path.join(home, '.config')
      : (process.env.XDG_CONFIG_HOME || path.join(home, '.config'));
    return { platform, home, appData: appSupport, localAppData: appSupport, programsDir: '/Applications', configHome };
  }

  const configHome = isTestHome
    ? path.join(home, '.config')
    : (process.env.XDG_CONFIG_HOME || path.join(home, '.config'));
  const localShare = isTestHome
    ? path.join(home, '.local', 'share')
    : (process.env.XDG_DATA_HOME || path.join(home, '.local', 'share'));
  return { platform, home, appData: configHome, localAppData: localShare, programsDir: '/usr/local/bin', configHome };
}

export function getSystemInfo() {
  return {
    platform: getPlatformId(),
    osType: os.type(),
    osRelease: os.release(),
    arch: os.arch(),
    nodeVersion: process.version,
    hostname: os.hostname(),
    totalMemoryGB: Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10,
    cpus: os.cpus().length,
  };
}
