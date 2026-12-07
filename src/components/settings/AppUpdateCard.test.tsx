import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RELEASES_PAGE_URL, UpdaterService } from '@/services/updaterService';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUpdaterStore } from '@/stores/updaterStore';
import { AppUpdateCard } from './AppUpdateCard';

const runtime = vi.hoisted(() => ({ isDesktop: true }));

vi.mock('@/services/fileRepository/tauriFileRepository', () => ({
  isTauriRuntime: () => runtime.isDesktop,
}));

describe('AppUpdateCard', () => {
  beforeEach(() => {
    runtime.isDesktop = true;
    useSettingsStore.setState({ autoCheckUpdate: true });
    useUpdaterStore.getState().reset();
    useUpdaterStore.setState({ currentVersion: '1.1.12' });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders nothing outside the desktop app', () => {
    runtime.isDesktop = false;
    const { container } = render(<AppUpdateCard locale="zh-CN" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders version badge, auto-check switch, and triggers manual check', () => {
    const checkSpy = vi.spyOn(useUpdaterStore.getState(), 'checkForUpdate').mockResolvedValue(null);

    render(<AppUpdateCard locale="zh-CN" />);

    expect(screen.getByText('当前版本 v1.1.12')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /检查更新/ }));
    expect(checkSpy).toHaveBeenCalledWith({ silent: false });

    const autoCheckSwitch = screen.getByRole('switch', { name: '启动时自动检查更新' });
    expect(autoCheckSwitch.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(autoCheckSwitch);
    expect(useSettingsStore.getState().autoCheckUpdate).toBe(false);
  });

  it('displays available update details and triggers one-click install', () => {
    const installSpy = vi
      .spyOn(useUpdaterStore.getState(), 'downloadAndInstall')
      .mockResolvedValue(true);

    useUpdaterStore.setState({
      status: 'available',
      availableUpdate: {
        version: '1.2.0',
        currentVersion: '1.1.12',
        body: 'Added one-click updater',
      },
    });

    render(<AppUpdateCard locale="zh-CN" />);

    expect(screen.getByText('发现新版本 v1.2.0')).toBeTruthy();
    expect(screen.getByText('Added one-click updater')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /立即更新/ }));
    expect(installSpy).toHaveBeenCalledOnce();
  });

  it('displays download progress, ready relaunch button, and manual fallback on error', () => {
    const relaunchSpy = vi.spyOn(useUpdaterStore.getState(), 'relaunch').mockResolvedValue(undefined);

    useUpdaterStore.setState({
      status: 'downloading',
      progress: { downloadedBytes: 42, totalBytes: 100, percent: 42 },
    });

    const { rerender } = render(<AppUpdateCard locale="zh-CN" />);
    expect(screen.getByText('正在下载更新 42%…')).toBeTruthy();

    useUpdaterStore.setState({ status: 'ready' });
    rerender(<AppUpdateCard locale="zh-CN" />);
    fireEvent.click(screen.getByRole('button', { name: '立即重启' }));
    expect(relaunchSpy).toHaveBeenCalledOnce();

    const openReleasesSpy = vi
      .spyOn(UpdaterService, 'openReleasesPage')
      .mockResolvedValue(undefined);
    useUpdaterStore.setState({
      status: 'error',
      error: 'Connection reset',
      availableUpdate: null,
    });
    rerender(<AppUpdateCard locale="zh-CN" />);
    expect(screen.getByText('Connection reset')).toBeTruthy();
    const fallbackLink = screen.getByRole('link', { name: '前往 GitHub Releases 手动下载' });
    expect(fallbackLink.getAttribute('href')).toBe(RELEASES_PAGE_URL);
    fireEvent.click(fallbackLink);
    expect(openReleasesSpy).toHaveBeenCalledOnce();
  });
});
