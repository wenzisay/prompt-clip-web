import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RELEASES_PAGE_URL,
  checkForAppUpdate,
  getCurrentAppVersion,
  openReleasesPage,
  relaunchApp,
  type UpdateDownloadProgress,
} from './updaterService';

const runtime = vi.hoisted(() => ({ isDesktop: false }));
const getVersionMock = vi.hoisted(() => vi.fn());
const checkMock = vi.hoisted(() => vi.fn());
const relaunchMock = vi.hoisted(() => vi.fn());
const invokeMock = vi.hoisted(() => vi.fn());

vi.mock('@/services/fileRepository/tauriFileRepository', () => ({
  isTauriRuntime: () => runtime.isDesktop,
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: invokeMock,
}));

vi.mock('@tauri-apps/api/app', () => ({
  getVersion: getVersionMock,
}));

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: checkMock,
}));

vi.mock('@tauri-apps/plugin-process', () => ({
  relaunch: relaunchMock,
}));

describe('updaterService', () => {
  beforeEach(() => {
    runtime.isDesktop = false;
    getVersionMock.mockReset();
    checkMock.mockReset();
    relaunchMock.mockReset();
    invokeMock.mockReset();
  });

  it('acts as a no-op outside the Tauri desktop runtime', async () => {
    await expect(getCurrentAppVersion()).resolves.toBeNull();
    await expect(checkForAppUpdate()).resolves.toBeNull();
    await expect(relaunchApp()).resolves.toBeUndefined();

    expect(getVersionMock).not.toHaveBeenCalled();
    expect(checkMock).not.toHaveBeenCalled();
    expect(relaunchMock).not.toHaveBeenCalled();
  });

  it('reads current app version and returns null when already up to date', async () => {
    runtime.isDesktop = true;
    getVersionMock.mockResolvedValue('1.1.12');
    checkMock.mockResolvedValue(null);

    await expect(getCurrentAppVersion()).resolves.toBe('1.1.12');
    await expect(checkForAppUpdate()).resolves.toBeNull();
  });

  it('wraps an available update and reports download progress', async () => {
    runtime.isDesktop = true;
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const downloadAndInstallMock = vi.fn().mockImplementation(async (callback) => {
      callback({ event: 'Started', data: { contentLength: 200 } });
      callback({ event: 'Progress', data: { chunkLength: 50 } });
      callback({ event: 'Progress', data: { chunkLength: 100 } });
      callback({ event: 'Finished' });
    });

    checkMock.mockResolvedValue({
      version: '1.2.0',
      currentVersion: '1.1.12',
      date: '2026-12-07T00:00:00Z',
      body: 'Bug fixes and updater support',
      downloadAndInstall: downloadAndInstallMock,
      close: closeMock,
    });

    const handle = await checkForAppUpdate();
    expect(handle).not.toBeNull();
    expect(handle?.version).toBe('1.2.0');
    expect(handle?.currentVersion).toBe('1.1.12');
    expect(handle?.body).toBe('Bug fixes and updater support');

    const events: UpdateDownloadProgress[] = [];
    await handle?.downloadAndInstall((progress) => {
      events.push(progress);
    });

    expect(events).toEqual([
      { downloadedBytes: 0, totalBytes: 200, percent: 0 },
      { downloadedBytes: 50, totalBytes: 200, percent: 25 },
      { downloadedBytes: 150, totalBytes: 200, percent: 75 },
      { downloadedBytes: 200, totalBytes: 200, percent: 100 },
    ]);

    await handle?.close();
    expect(closeMock).toHaveBeenCalledOnce();
  });

  it('delegates relaunch to the Tauri process plugin', async () => {
    runtime.isDesktop = true;
    relaunchMock.mockResolvedValue(undefined);

    await relaunchApp();

    expect(relaunchMock).toHaveBeenCalledOnce();
  });

  it('opens the releases page via Tauri command in desktop mode', async () => {
    runtime.isDesktop = true;
    invokeMock.mockResolvedValue(undefined);

    await openReleasesPage();

    expect(invokeMock).toHaveBeenCalledWith('open_external_url', {
      url: RELEASES_PAGE_URL,
    });
  });
});
