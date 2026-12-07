/**
 * 桌面端启动静默检查更新 Hook
 *
 * 仅在 Tauri 桌面端生效：
 * 1. 读取当前应用版本号；
 * 2. 若开启自动检查更新，延迟数秒静默请求 GitHub Releases；
 * 3. 发现新版本时，弹出一条带「查看更新」动作的轻量 Toast 通知（每次运行同一版本只提醒一次）。
 */

import { useEffect } from 'react';
import { messages } from '@/i18n';
import { isTauriRuntime } from '@/services/fileRepository/tauriFileRepository';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';
import { useUpdaterStore } from '@/stores/updaterStore';

export const AUTO_UPDATE_CHECK_DELAY_MS = 3000;
const UPDATE_TOAST_DURATION_MS = 8000;

export function useAutoUpdateCheck(): void {
  const autoCheckUpdate = useSettingsStore((state) => state.autoCheckUpdate);

  useEffect(() => {
    if (!isTauriRuntime()) return;

    void useUpdaterStore.getState().loadCurrentVersion();
  }, []);

  useEffect(() => {
    if (!isTauriRuntime() || !autoCheckUpdate) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void useUpdaterStore
        .getState()
        .checkForUpdate({ silent: true })
        .then((update) => {
          if (cancelled || !update) return;

          const updaterState = useUpdaterStore.getState();
          if (updaterState.hasNotifiedVersion === update.version) return;

          updaterState.markVersionNotified(update.version);
          const locale = useSettingsStore.getState().locale;
          const t = messages[locale];

          useUIStore.getState().addToast({
            type: 'info',
            message: t.settings.update.toastAvailable(update.version),
            duration: UPDATE_TOAST_DURATION_MS,
            action: {
              label: t.settings.update.toastAction,
              onClick: () => {
                useUIStore.getState().openSettingsModal('about');
              },
            },
          });
        });
    }, AUTO_UPDATE_CHECK_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [autoCheckUpdate]);
}
