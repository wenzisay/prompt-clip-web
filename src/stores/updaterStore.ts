/**
 * 桌面端应用更新状态管理
 */

import { create } from 'zustand';
import {
  UpdaterService,
  type AvailableUpdateInfo,
  type UpdateDownloadProgress,
  type UpdateHandle,
} from '@/services/updaterService';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'error';

interface UpdaterState {
  status: UpdateStatus;
  currentVersion: string | null;
  availableUpdate: AvailableUpdateInfo | null;
  progress: UpdateDownloadProgress | null;
  error: string | null;
  hasNotifiedVersion: string | null;
  lastCheckedAt: number | null;
  loadCurrentVersion: () => Promise<string | null>;
  checkForUpdate: (options?: { silent?: boolean }) => Promise<AvailableUpdateInfo | null>;
  downloadAndInstall: () => Promise<boolean>;
  relaunch: () => Promise<void>;
  markVersionNotified: (version: string) => void;
  reset: () => void;
}

let pendingHandle: UpdateHandle | null = null;

async function releasePendingHandle(): Promise<void> {
  const handle = pendingHandle;
  pendingHandle = null;
  if (!handle) return;

  try {
    await handle.close();
  } catch {
    // 忽略底层资源释放异常
  }
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  return 'Unknown update error';
}

export const useUpdaterStore = create<UpdaterState>()((set, get) => ({
  status: 'idle',
  currentVersion: null,
  availableUpdate: null,
  progress: null,
  error: null,
  hasNotifiedVersion: null,
  lastCheckedAt: null,

  loadCurrentVersion: async () => {
    try {
      const version = await UpdaterService.getCurrentAppVersion();
      if (version) {
        set({ currentVersion: version });
      }
      return version;
    } catch {
      return null;
    }
  },

  checkForUpdate: async (options) => {
    const silent = options?.silent ?? false;
    const { status, availableUpdate } = get();
    if (status === 'checking' || status === 'downloading' || status === 'ready') {
      return availableUpdate;
    }

    set({
      status: 'checking',
      error: null,
    });

    try {
      const handle = await UpdaterService.checkForAppUpdate();
      const checkedAt = Date.now();

      if (!handle) {
        await releasePendingHandle();
        set({
          status: 'up-to-date',
          availableUpdate: null,
          progress: null,
          error: null,
          lastCheckedAt: checkedAt,
        });
        return null;
      }

      await releasePendingHandle();
      pendingHandle = handle;
      const info: AvailableUpdateInfo = {
        version: handle.version,
        currentVersion: handle.currentVersion,
        date: handle.date,
        body: handle.body,
      };
      set({
        status: 'available',
        currentVersion: handle.currentVersion || get().currentVersion,
        availableUpdate: info,
        progress: null,
        error: null,
        lastCheckedAt: checkedAt,
      });
      return info;
    } catch (error) {
      if (silent) {
        console.warn('Silent update check failed:', error);
        set((state) => ({
          status: state.availableUpdate ? 'available' : 'idle',
          error: null,
        }));
      } else {
        set({
          status: 'error',
          error: toErrorMessage(error),
        });
      }
      return null;
    }
  },

  downloadAndInstall: async () => {
    const { status } = get();
    if (status === 'downloading' || !pendingHandle) {
      return false;
    }

    const handle = pendingHandle;
    set({
      status: 'downloading',
      progress: {
        downloadedBytes: 0,
        totalBytes: null,
        percent: null,
      },
      error: null,
    });

    try {
      await handle.downloadAndInstall((progress) => {
        set({ progress });
      });
      set({
        status: 'ready',
        progress: {
          downloadedBytes: get().progress?.downloadedBytes ?? 0,
          totalBytes: get().progress?.totalBytes ?? null,
          percent: 100,
        },
        error: null,
      });
      return true;
    } catch (error) {
      set({
        status: 'error',
        error: toErrorMessage(error),
      });
      return false;
    }
  },

  relaunch: async () => {
    await UpdaterService.relaunchApp();
  },

  markVersionNotified: (version) => {
    set({ hasNotifiedVersion: version });
  },

  reset: () => {
    void releasePendingHandle();
    set({
      status: 'idle',
      currentVersion: null,
      availableUpdate: null,
      progress: null,
      error: null,
      hasNotifiedVersion: null,
      lastCheckedAt: null,
    });
  },
}));
