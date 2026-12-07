/**
 * 桌面端软件更新卡片组件
 */

import { useEffect } from 'react';
import { Button } from '@/components/common';
import { messages, type Locale } from '@/i18n';
import { isTauriRuntime } from '@/services/fileRepository/tauriFileRepository';
import { RELEASES_PAGE_URL, UpdaterService } from '@/services/updaterService';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUpdaterStore } from '@/stores/updaterStore';

export interface AppUpdateCardProps {
  locale: Locale;
}

export function AppUpdateCard({ locale }: AppUpdateCardProps) {
  const t = messages[locale].settings.update;
  const isDesktop = isTauriRuntime();
  const autoCheckUpdate = useSettingsStore((state) => state.autoCheckUpdate);
  const setAutoCheckUpdate = useSettingsStore((state) => state.setAutoCheckUpdate);
  const status = useUpdaterStore((state) => state.status);
  const currentVersion = useUpdaterStore((state) => state.currentVersion);
  const availableUpdate = useUpdaterStore((state) => state.availableUpdate);
  const progress = useUpdaterStore((state) => state.progress);
  const error = useUpdaterStore((state) => state.error);
  const loadCurrentVersion = useUpdaterStore((state) => state.loadCurrentVersion);
  const checkForUpdate = useUpdaterStore((state) => state.checkForUpdate);
  const downloadAndInstall = useUpdaterStore((state) => state.downloadAndInstall);
  const relaunch = useUpdaterStore((state) => state.relaunch);

  useEffect(() => {
    if (!isDesktop || currentVersion) return;
    void loadCurrentVersion();
  }, [currentVersion, isDesktop, loadCurrentVersion]);

  if (!isDesktop) return null;

  const isChecking = status === 'checking';
  const isDownloading = status === 'downloading';
  const isReady = status === 'ready';

  return (
    <div className="mb-6 rounded-lg border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-fg">{t.title}</h4>
            {currentVersion && (
              <span className="rounded-md bg-surface-dim px-2 py-0.5 font-mono text-xs text-muted">
                {t.currentVersion(currentVersion)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">{t.description}</p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={isChecking || isDownloading || isReady}
          onClick={() => void checkForUpdate({ silent: false })}
        >
          <span className="material-symbols-outlined mr-1 text-[16px]" aria-hidden="true">
            refresh
          </span>
          {isChecking ? t.checking : t.checkButton}
        </Button>
      </div>

      {/* 启动自动检查开关 */}
      <div className="mt-4 flex items-start justify-between gap-4 border-t border-border pt-4">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-fg">{t.autoCheckLabel}</div>
          <p className="mt-1 text-xs text-muted">{t.autoCheckDescription}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoCheckUpdate}
          aria-label={t.autoCheckLabel}
          onClick={() => setAutoCheckUpdate(!autoCheckUpdate)}
          className={`
            relative h-7 w-12 shrink-0 rounded-full border transition-colors
            ${autoCheckUpdate ? 'border-accent bg-accent' : 'border-border bg-surfaceHigh'}
          `}
        >
          <span
            className={`
              absolute left-0 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform
              ${autoCheckUpdate ? 'translate-x-6' : 'translate-x-1'}
            `}
          />
        </button>
      </div>

      {/* 已是最新 */}
      {status === 'up-to-date' && (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            check
          </span>
          <span>{t.upToDate}</span>
        </div>
      )}

      {/* 发现新版本 */}
      {status === 'available' && availableUpdate && (
        <div className="mt-4 rounded-lg border border-accent/25 bg-accent-soft px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-accent">
                {t.availableTitle(availableUpdate.version)}
              </div>
              <p className="mt-0.5 text-xs text-fg/80">{t.availableDescription}</p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => void downloadAndInstall()}
            >
              <span className="material-symbols-outlined mr-1 text-[16px]" aria-hidden="true">
                download
              </span>
              {t.installButton}
            </Button>
          </div>
          {availableUpdate.body && (
            <div className="mt-3 border-t border-accent/15 pt-2.5">
              <div className="text-xs font-medium text-fg/80">{t.releaseNotes}</div>
              <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-line text-xs leading-5 text-muted">
                {availableUpdate.body}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 下载安装中 */}
      {isDownloading && (
        <div className="mt-4 rounded-lg bg-surface-dim px-4 py-3">
          <div className="flex items-center justify-between text-xs font-medium text-fg">
            <span>{t.downloading(progress?.percent ?? null)}</span>
            {progress?.percent !== null && progress?.percent !== undefined && (
              <span className="font-mono text-muted">{progress.percent}%</span>
            )}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-high">
            <div
              className={`h-full rounded-full bg-accent transition-all duration-200 ${
                progress?.percent === null || progress?.percent === undefined
                  ? 'w-1/2 animate-pulse'
                  : ''
              }`}
              style={
                progress?.percent !== null && progress?.percent !== undefined
                  ? { width: `${progress.percent}%` }
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {/* 已安装待重启 */}
      {isReady && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3">
          <div>
            <div className="text-sm font-semibold text-emerald-800">{t.readyTitle}</div>
            <p className="mt-0.5 text-xs text-emerald-700">{t.readyDescription}</p>
          </div>
          <Button type="button" size="sm" onClick={() => void relaunch()}>
            {t.relaunchButton}
          </Button>
        </div>
      )}

      {/* 错误与手动兜底 */}
      {status === 'error' && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <div className="flex items-center gap-1.5 font-medium">
            <span className="material-symbols-outlined text-[18px] text-red-600" aria-hidden="true">
              error
            </span>
            <span>{t.errorTitle}</span>
          </div>
          {error && <p className="mt-1 break-all font-mono text-xs text-red-700/90">{error}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void (availableUpdate ? downloadAndInstall() : checkForUpdate({ silent: false }))
              }
            >
              {t.retryButton}
            </Button>
            <a
              href={RELEASES_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                event.preventDefault();
                void UpdaterService.openReleasesPage();
              }}
              className="text-xs font-medium text-red-700 underline underline-offset-2 hover:text-red-900"
            >
              {t.manualDownloadLink}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
