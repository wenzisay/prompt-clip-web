/**
 * 桌面端自动更新服务（基于 Tauri updater 插件 + GitHub Releases）
 *
 * 仅在 Tauri 桌面端生效；Web 端全部返回空结果，零网络请求。
 */

import { isTauriRuntime } from '@/services/fileRepository/tauriFileRepository';

export const RELEASES_PAGE_URL =
  'https://github.com/wenzisay/prompt-clip-web/releases/latest';

export interface UpdateDownloadProgress {
  downloadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
}

export interface AvailableUpdateInfo {
  version: string;
  currentVersion: string;
  date?: string;
  body?: string;
}

export interface UpdateHandle extends AvailableUpdateInfo {
  downloadAndInstall: (
    onProgress?: (progress: UpdateDownloadProgress) => void
  ) => Promise<void>;
  close: () => Promise<void>;
}

function calculatePercent(downloadedBytes: number, totalBytes: number | null): number | null {
  if (!totalBytes || totalBytes <= 0) return null;
  return Math.min(100, Math.round((downloadedBytes / totalBytes) * 100));
}

export async function getCurrentAppVersion(): Promise<string | null> {
  if (!isTauriRuntime()) return null;

  const { getVersion } = await import('@tauri-apps/api/app');
  return getVersion();
}

export async function checkForAppUpdate(): Promise<UpdateHandle | null> {
  if (!isTauriRuntime()) return null;

  const { check } = await import('@tauri-apps/plugin-updater');
  const update = await check();
  if (!update) return null;

  return {
    version: update.version,
    currentVersion: update.currentVersion,
    date: update.date,
    body: update.body,
    downloadAndInstall: async (onProgress) => {
      let downloadedBytes = 0;
      let totalBytes: number | null = null;

      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          totalBytes =
            typeof event.data.contentLength === 'number' && event.data.contentLength > 0
              ? event.data.contentLength
              : null;
          onProgress?.({
            downloadedBytes: 0,
            totalBytes,
            percent: calculatePercent(0, totalBytes),
          });
        } else if (event.event === 'Progress') {
          downloadedBytes += event.data.chunkLength;
          onProgress?.({
            downloadedBytes,
            totalBytes,
            percent: calculatePercent(downloadedBytes, totalBytes),
          });
        } else if (event.event === 'Finished') {
          onProgress?.({
            downloadedBytes: totalBytes ?? downloadedBytes,
            totalBytes,
            percent: 100,
          });
        }
      });
    },
    close: async () => {
      await update.close();
    },
  };
}

export async function relaunchApp(): Promise<void> {
  if (!isTauriRuntime()) return;

  const { relaunch } = await import('@tauri-apps/plugin-process');
  await relaunch();
}

export async function openReleasesPage(): Promise<void> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('open_external_url', { url: RELEASES_PAGE_URL });
    return;
  }

  if (typeof window !== 'undefined') {
    window.open(RELEASES_PAGE_URL, '_blank', 'noopener,noreferrer');
  }
}

export const UpdaterService = {
  RELEASES_PAGE_URL,
  getCurrentAppVersion,
  checkForAppUpdate,
  relaunchApp,
  openReleasesPage,
} as const;
