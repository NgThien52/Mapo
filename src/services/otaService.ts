import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

const OTA_BASE_URL = 'https://github.com/NgThien52/Mapo/releases/download/latest';
const OTA_VERSION_KEY = 'mapo_ota_installed_version';

interface RemoteVersionManifest {
  version: string;
  bundleUrl?: string;
  publishedAt?: string;
}

export async function initOtaUpdater(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    // Always notify native shell that current web bundle booted cleanly to prevent rollback
    await CapacitorUpdater.notifyAppReady();
  } catch (err) {
    console.warn('[Mapo OTA] notifyAppReady warning:', err);
  }

  // Silently check GitHub Releases tag `latest` for newer web bundle
  try {
    const res = await fetch(`${OTA_BASE_URL}/version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return;

    const remote = (await res.json()) as RemoteVersionManifest;
    if (!remote.version) return;

    const currentVersion = localStorage.getItem(OTA_VERSION_KEY) || '1.0.0';
    if (remote.version === currentVersion) {
      return;
    }

    const bundleUrl = remote.bundleUrl || `${OTA_BASE_URL}/web-bundle.zip`;
    const downloaded = await CapacitorUpdater.download({
      url: bundleUrl,
      version: remote.version,
    });

    if (downloaded?.id) {
      localStorage.setItem(OTA_VERSION_KEY, remote.version);
      await CapacitorUpdater.set(downloaded);
    }
  } catch (err) {
    // Non-blocking: app continues normally if offline or no release published yet
    console.info('[Mapo OTA] Update check skipped:', err);
  }
}
