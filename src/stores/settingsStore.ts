/**
 * 设置状态管理
 */

import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { DEFAULT_LOCALE } from '@/i18n/messages';
import type { Locale } from '@/i18n/types';
import type { HistoryVersionSettings } from '@/services/folderConfigService';
import { AnalyticsService } from '@/services/analyticsService';

export const DEFAULT_HISTORY_SETTINGS: HistoryVersionSettings = {
  enabled: false,
  retentionDays: 30,
};

export const DEFAULT_SHARE_AUTHOR_NAME = '';

export const DEFAULT_FILE_WATCHING_ENABLED = false;

export const DEFAULT_QUICK_SEARCH_ENABLED = true;

/** 是否启用使用统计上报（仅 Web 端生效；桌面端被 service 门禁拦住）。 */
export const DEFAULT_ANALYTICS_ENABLED = true;

/** 是否在桌面端启动时自动检查应用更新 */
export const DEFAULT_AUTO_CHECK_UPDATE = true;

/** 快速搜索浮窗的全局快捷键默认值（Tauri 跨平台写法：mac→Cmd，win/linux→Ctrl） */
export const DEFAULT_QUICK_SEARCH_SHORTCUT = 'CommandOrControl+Shift+Space';

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function getSettingsStorage(): StateStorage {
  if (typeof localStorage === 'undefined') {
    return noopStorage;
  }

  return localStorage;
}

export function detectInitialLocale(languages: readonly string[] | undefined): Locale {
  const normalizedLanguages = languages
    ?.map((language) => language.toLowerCase())
    .filter(Boolean) ?? [];

  const hasTraditionalChinese = normalizedLanguages.some(
    (language) =>
      language === 'zh-tw' ||
      language === 'zh-hant' ||
      language.startsWith('zh-hant-') ||
      language === 'zh-hk' ||
      language === 'zh-mo'
  );

  const hasSimplifiedChinese = normalizedLanguages.some(
    (language) =>
      language === 'zh-cn' ||
      language === 'zh-hans' ||
      language.startsWith('zh-hans-') ||
      language === 'zh-sg'
  );

  const hasJapanese = normalizedLanguages.some(
    (language) => language === 'ja' || language.startsWith('ja-')
  );

  if (hasTraditionalChinese) {
    return 'zh-TW';
  }
  if (hasSimplifiedChinese) {
    return 'zh-CN';
  }
  if (hasJapanese) {
    return 'ja-JP';
  }
  return DEFAULT_LOCALE;
}

function getBrowserLanguages(): readonly string[] | undefined {
  if (typeof navigator === 'undefined') {
    return undefined;
  }

  if (navigator.languages.length > 0) {
    return navigator.languages;
  }

  return navigator.language ? [navigator.language] : undefined;
}

interface SettingsState {
  /** 界面语言 */
  locale: Locale;
  /** 历史版本设置 */
  historySettings: HistoryVersionSettings;
  /** 分享图片作者名称 */
  shareAuthorName: string;
  /** 是否自动监听工作区文件变动 */
  fileWatchingEnabled: boolean;
  /** 是否启用全局快速搜索浮窗 */
  quickSearchEnabled: boolean;
  /** 快速搜索浮窗的全局快捷键 */
  quickSearchShortcut: string;
  /** 是否启用使用统计上报（仅 Web 端） */
  analyticsEnabled: boolean;
  /** 是否在桌面端启动时自动检查更新 */
  autoCheckUpdate: boolean;
  /** 设置界面语言 */
  setLocale: (locale: Locale) => void;
  /** 设置历史版本配置 */
  setHistorySettings: (historySettings: HistoryVersionSettings) => void;
  /** 设置分享图片作者名称 */
  setShareAuthorName: (shareAuthorName: string) => void;
  /** 设置是否自动监听工作区文件变动 */
  setFileWatchingEnabled: (enabled: boolean) => void;
  /** 设置是否启用全局快速搜索 */
  setQuickSearchEnabled: (enabled: boolean) => void;
  /** 设置快速搜索快捷键 */
  setQuickSearchShortcut: (shortcut: string) => void;
  /** 设置是否启用使用统计上报（即时生效） */
  setAnalyticsEnabled: (enabled: boolean) => void;
  /** 设置是否在桌面端启动时自动检查更新 */
  setAutoCheckUpdate: (enabled: boolean) => void;
  /** 重置为默认设置 */
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      locale: detectInitialLocale(getBrowserLanguages()),
      historySettings: DEFAULT_HISTORY_SETTINGS,
      shareAuthorName: DEFAULT_SHARE_AUTHOR_NAME,
      fileWatchingEnabled: DEFAULT_FILE_WATCHING_ENABLED,
      quickSearchEnabled: DEFAULT_QUICK_SEARCH_ENABLED,
      quickSearchShortcut: DEFAULT_QUICK_SEARCH_SHORTCUT,
      analyticsEnabled: DEFAULT_ANALYTICS_ENABLED,
      autoCheckUpdate: DEFAULT_AUTO_CHECK_UPDATE,

      setLocale: (locale) => {
        set({ locale });
      },

      setHistorySettings: (historySettings) => {
        set({ historySettings });
      },

      setShareAuthorName: (shareAuthorName) => {
        set({ shareAuthorName });
      },

      setFileWatchingEnabled: (fileWatchingEnabled) => {
        set({ fileWatchingEnabled });
      },

      setQuickSearchEnabled: (quickSearchEnabled) => {
        set({ quickSearchEnabled });
      },

      setQuickSearchShortcut: (quickSearchShortcut) => {
        set({ quickSearchShortcut });
      },

      setAnalyticsEnabled: (analyticsEnabled) => {
        set({ analyticsEnabled });
        // 单向通知 service（store → service），开关即时生效
        AnalyticsService.setAnalyticsEnabled(analyticsEnabled);
      },

      setAutoCheckUpdate: (autoCheckUpdate) => {
        set({ autoCheckUpdate });
      },

      resetSettings: () => {
        set({
          historySettings: DEFAULT_HISTORY_SETTINGS,
          shareAuthorName: DEFAULT_SHARE_AUTHOR_NAME,
          fileWatchingEnabled: DEFAULT_FILE_WATCHING_ENABLED,
          quickSearchEnabled: DEFAULT_QUICK_SEARCH_ENABLED,
          quickSearchShortcut: DEFAULT_QUICK_SEARCH_SHORTCUT,
          analyticsEnabled: DEFAULT_ANALYTICS_ENABLED,
          autoCheckUpdate: DEFAULT_AUTO_CHECK_UPDATE,
        });
        AnalyticsService.setAnalyticsEnabled(DEFAULT_ANALYTICS_ENABLED);
      },
    }),
    {
      name: 'promptclip-settings',
      storage: createJSONStorage(getSettingsStorage),
      partialize: (state) => ({
        locale: state.locale,
        fileWatchingEnabled: state.fileWatchingEnabled,
        quickSearchEnabled: state.quickSearchEnabled,
        quickSearchShortcut: state.quickSearchShortcut,
        analyticsEnabled: state.analyticsEnabled,
        autoCheckUpdate: state.autoCheckUpdate,
      }),
    }
  )
);
