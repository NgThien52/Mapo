import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

const OTA_BASE_URL = 'https://github.com/NgThien52/Mapo/releases/download/latest';
const OTA_VERSION_KEY = 'mapo_ota_installed_version';

export const APP_VERSION = '1.0.0';

interface RemoteVersionManifest {
  version: string;
  bundleUrl?: string;
  publishedAt?: string;
}

export interface OtaCheckResult {
  status: 'web' | 'up-to-date' | 'updated' | 'error';
  message: string;
  version?: string;
}

export async function initOtaUpdater(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    await CapacitorUpdater.notifyAppReady();
  } catch (err) {
    console.warn('[Mapo OTA] notifyAppReady warning:', err);
  }

  await checkOtaUpdateManual(true);
}

export async function checkOtaUpdateManual(silent = false): Promise<OtaCheckResult> {
  try {
    const res = await fetch(`${OTA_BASE_URL}/version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        status: 'up-to-date',
        message: `Bạn đang dùng phiên bản mới nhất (Mapo v${APP_VERSION}).`,
        version: APP_VERSION,
      };
    }

    const remote = (await res.json()) as RemoteVersionManifest;
    if (!remote.version) {
      return {
        status: 'up-to-date',
        message: `Bạn đang dùng phiên bản mới nhất (Mapo v${APP_VERSION}).`,
        version: APP_VERSION,
      };
    }

    if (!Capacitor.isNativePlatform()) {
      return {
        status: 'web',
        message: `Bản Web luôn tự động mới nhất (OTA mới nhất: ${remote.version}).`,
        version: remote.version,
      };
    }

    const currentVersion = localStorage.getItem(OTA_VERSION_KEY) || APP_VERSION;
    if (remote.version === currentVersion) {
      return {
        status: 'up-to-date',
        message: `Ứng dụng đã ở bản OTA mới nhất (${currentVersion}).`,
        version: currentVersion,
      };
    }

    const bundleUrl = remote.bundleUrl || `${OTA_BASE_URL}/web-bundle.zip`;
    const downloaded = await CapacitorUpdater.download({
      url: bundleUrl,
      version: remote.version,
    });

    if (downloaded?.id) {
      localStorage.setItem(OTA_VERSION_KEY, remote.version);
      await CapacitorUpdater.set(downloaded);
      return {
        status: 'updated',
        message: `Đã tải và áp dụng bản cập nhật OTA ${remote.version}!`,
        version: remote.version,
      };
    }

    return {
      status: 'up-to-date',
      message: `Ứng dụng đang hoạt động ổn định (v${APP_VERSION}).`,
      version: currentVersion,
    };
  } catch (err) {
    if (!silent) {
      console.info('[Mapo OTA] Check failed:', err);
    }
    return {
      status: 'error',
      message: 'Không thể kết nối máy chủ cập nhật OTA. Hãy kiểm tra kết nối mạng.',
    };
  }
}
