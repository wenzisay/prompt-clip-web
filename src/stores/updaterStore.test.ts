import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UpdaterService, type UpdateHandle } from '@/services/updaterService';
import { useUpdaterStore } from './updaterStore';

function createMockHandle(overrides: Partial<UpdateHandle> = {}): UpdateHandle {
  return {
    version: '1.2.0',
    currentVersion: '1.1.12',
    body: 'New release',
    downloadAndInstall: vi.fn().mockImplementation(async (onProgress) => {
      onProgress?.({ downloadedBytes: 50, totalBytes: 100, percent: 50 });
      onProgress?.({ downloadedBytes: 100, totalBytes: 100, percent: 100 });
    }),
    close: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('updaterStore', () => {
  beforeEach(() => {
    useUpdaterStore.getState().reset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    useUpdaterStore.getState().reset();
  });

  it('suppresses errors during silent startup check', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(UpdaterService, 'checkForAppUpdate').mockRejectedValue(new Error('Network timeout'));

    const result = await useUpdaterStore.getState().checkForUpdate({ silent: true });

    expect(result).toBeNull();
    expect(useUpdaterStore.getState().status).toBe('idle');
    expect(useUpdaterStore.getState().error).toBeNull();
    expect(warnSpy).toHaveBeenCalledOnce();
  });

  it('records error state on manual check failure', async () => {
    vi.spyOn(UpdaterService, 'checkForAppUpdate').mockRejectedValue(new Error('Network timeout'));

    const result = await useUpdaterStore.getState().checkForUpdate({ silent: false });

    expect(result).toBeNull();
    expect(useUpdaterStore.getState().status).toBe('error');
    expect(useUpdaterStore.getState().error).toBe('Network timeout');
  });

  it('tracks available update, download progress, ready state, and relaunch', async () => {
    const handle = createMockHandle();
    vi.spyOn(UpdaterService, 'checkForAppUpdate').mockResolvedValue(handle);
    const relaunchSpy = vi.spyOn(UpdaterService, 'relaunchApp').mockResolvedValue(undefined);

    const found = await useUpdaterStore.getState().checkForUpdate();
    expect(found?.version).toBe('1.2.0');
    expect(useUpdaterStore.getState().status).toBe('available');
    expect(useUpdaterStore.getState().currentVersion).toBe('1.1.12');

    const installed = await useUpdaterStore.getState().downloadAndInstall();
    expect(installed).toBe(true);
    expect(useUpdaterStore.getState().status).toBe('ready');
    expect(useUpdaterStore.getState().progress?.percent).toBe(100);

    await useUpdaterStore.getState().relaunch();
    expect(relaunchSpy).toHaveBeenCalledOnce();
  });

  it('keeps availableUpdate when download fails so the user can retry', async () => {
    const handle = createMockHandle({
      downloadAndInstall: vi.fn().mockRejectedValue(new Error('Checksum mismatch')),
    });
    vi.spyOn(UpdaterService, 'checkForAppUpdate').mockResolvedValue(handle);

    await useUpdaterStore.getState().checkForUpdate();
    const installed = await useUpdaterStore.getState().downloadAndInstall();

    expect(installed).toBe(false);
    expect(useUpdaterStore.getState().status).toBe('error');
    expect(useUpdaterStore.getState().error).toBe('Checksum mismatch');
    expect(useUpdaterStore.getState().availableUpdate?.version).toBe('1.2.0');
  });

  it('releases the previous handle when a subsequent check finds up-to-date', async () => {
    const firstHandle = createMockHandle();
    const checkSpy = vi
      .spyOn(UpdaterService, 'checkForAppUpdate')
      .mockResolvedValueOnce(firstHandle)
      .mockResolvedValueOnce(null);

    await useUpdaterStore.getState().checkForUpdate();
    await useUpdaterStore.getState().checkForUpdate();

    expect(checkSpy).toHaveBeenCalledTimes(2);
    expect(firstHandle.close).toHaveBeenCalledOnce();
    expect(useUpdaterStore.getState().status).toBe('up-to-date');
    expect(useUpdaterStore.getState().availableUpdate).toBeNull();
  });
});
