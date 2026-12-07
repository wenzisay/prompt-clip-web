import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UpdaterService } from '@/services/updaterService';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';
import { useUpdaterStore } from '@/stores/updaterStore';
import { AUTO_UPDATE_CHECK_DELAY_MS, useAutoUpdateCheck } from './useAutoUpdateCheck';

const runtime = vi.hoisted(() => ({ isDesktop: true }));

vi.mock('@/services/fileRepository/tauriFileRepository', () => ({
  isTauriRuntime: () => runtime.isDesktop,
}));

function TestHost() {
  useAutoUpdateCheck();
  return null;
}

describe('useAutoUpdateCheck', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    runtime.isDesktop = true;
    useUpdaterStore.getState().reset();
    useSettingsStore.setState({ locale: 'zh-CN', autoCheckUpdate: true });
    useUIStore.setState({ toasts: [], modalType: null, settingsInitialTab: 'general' });
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    useUpdaterStore.getState().reset();
  });

  it('does nothing in the web runtime', async () => {
    runtime.isDesktop = false;
    const versionSpy = vi.spyOn(UpdaterService, 'getCurrentAppVersion').mockResolvedValue('1.1.12');
    const checkSpy = vi.spyOn(UpdaterService, 'checkForAppUpdate').mockResolvedValue(null);

    render(<TestHost />);
    await act(async () => {
      vi.advanceTimersByTime(AUTO_UPDATE_CHECK_DELAY_MS + 100);
      await Promise.resolve();
    });

    expect(versionSpy).not.toHaveBeenCalled();
    expect(checkSpy).not.toHaveBeenCalled();
  });

  it('checks once after delay and shows a toast with action to open about settings', async () => {
    vi.spyOn(UpdaterService, 'getCurrentAppVersion').mockResolvedValue('1.1.12');
    vi.spyOn(UpdaterService, 'checkForAppUpdate').mockResolvedValue({
      version: '1.2.0',
      currentVersion: '1.1.12',
      body: 'Release notes',
      downloadAndInstall: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    });

    render(<TestHost />);

    await act(async () => {
      vi.advanceTimersByTime(AUTO_UPDATE_CHECK_DELAY_MS);
      await Promise.resolve();
      await Promise.resolve();
    });

    const toasts = useUIStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0].message).toContain('v1.2.0');
    expect(toasts[0].action?.label).toBe('查看更新');

    act(() => {
      toasts[0].action?.onClick();
    });

    expect(useUIStore.getState().modalType).toBe('settings');
    expect(useUIStore.getState().settingsInitialTab).toBe('about');
  });

  it('skips automatic check when autoCheckUpdate is disabled', async () => {
    useSettingsStore.setState({ autoCheckUpdate: false });
    vi.spyOn(UpdaterService, 'getCurrentAppVersion').mockResolvedValue('1.1.12');
    const checkSpy = vi.spyOn(UpdaterService, 'checkForAppUpdate').mockResolvedValue(null);

    render(<TestHost />);
    await act(async () => {
      vi.advanceTimersByTime(AUTO_UPDATE_CHECK_DELAY_MS + 100);
      await Promise.resolve();
    });

    expect(checkSpy).not.toHaveBeenCalled();
  });
});
