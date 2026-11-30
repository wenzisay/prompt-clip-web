import { useEffect } from 'react';
import { fileRepository } from '@/services/fileRepository';
import { cancelLazyContentLoad } from '@/services/promptLazyLoader';
import { PromptService } from '@/services/promptService';
import { createWorkspaceChangeSource } from '@/services/workspaceChanges';
import type { WorkspaceChangeBatch } from '@/services/workspaceChanges';
import { WorkspaceIntegrityService } from '@/services/workspaceIntegrityService';
import { MetadataRepairService } from '@/services/metadataRepairService';
import { useMetadataRepairStore } from '@/stores/metadataRepairStore';
import { useFileStore } from '@/stores/fileStore';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';
import { messages } from '@/i18n';
import { pickNeighborAfterRemoval } from '@/utils/promptNavigation';

/**
 * 当前选中的 Prompt 被外部删除时：
 * - 两栏只读：选中邻居（没有则回网格），并提示
 * - 编辑中：不切换，由编辑表单显示「源文件已被删除」
 * - 新建中：不处理（取消新建时由详情区兜底）
 * - 网格：清掉选中
 */
export function handleSelectedPromptRemoval(previousIds: string[], currentIds: string[]): void {
  const ui = useUIStore.getState();
  const selectedId = ui.selectedPromptId;
  const current = new Set(currentIds);
  if (!selectedId || current.has(selectedId)) return;

  if (ui.isDetailOpen && ui.detailMode !== 'view') return;

  if (!ui.isDetailOpen) {
    ui.selectAfterRemoval(null);
    return;
  }

  const candidates = previousIds.filter((id) => id === selectedId || current.has(id));
  ui.selectAfterRemoval(pickNeighborAfterRemoval(candidates, selectedId));
  const locale = useSettingsStore.getState().locale;
  ui.addToast({
    type: 'info',
    message: messages[locale].app.promptRemovedExternally,
    duration: 3000,
  });
}

export function useWorkspaceFileWatcher(): void {
  const workspace = useFileStore((state) => state.workspace);
  const isAuthorized = useFileStore((state) => state.isAuthorized);
  const isEnabled = useSettingsStore((state) => state.fileWatchingEnabled);

  useEffect(() => {
    if (!isEnabled || !isAuthorized || !workspace) return;

    let isActive = true;
    let stopWatching: (() => void) | undefined;
    let isReloading = false;
    let hasPendingReload = false;
    const pendingCreatedPaths = new Set<string>();
    const source = createWorkspaceChangeSource(fileRepository);

    const reload = async (batch: WorkspaceChangeBatch): Promise<void> => {
      if (!isActive) return;
      for (const change of batch.changes) {
        if (change.kind === 'created') {
          pendingCreatedPaths.add(change.path);
        }
      }
      if (isReloading) {
        hasPendingReload = true;
        return;
      }

      isReloading = true;
      try {
        do {
          hasPendingReload = false;
          const newlyCreatedPaths = new Set(pendingCreatedPaths);
          pendingCreatedPaths.clear();
          cancelLazyContentLoad();
          const integrity = await WorkspaceIntegrityService.repairPromptIds(
            fileRepository,
            workspace,
            { newlyCreatedPaths }
          );
          if (integrity.failures.length > 0) {
            console.error('Failed to repair some prompt ids:', integrity.failures);
          }
          const prompts = await PromptService.loadPrompts(fileRepository, workspace);
          if (!isActive) return;

          // 重载前的列表顺序，用来给被外部删除的当前条找邻居
          const previousIds = usePromptStore.getState().filteredPrompts.map((prompt) => prompt.id);
          await usePromptStore.getState().setPrompts(prompts);
          if (newlyCreatedPaths.size > 0) {
            try {
              const metadataResult = await MetadataRepairService.scanPromptMetadata(
                fileRepository,
                workspace,
                { paths: newlyCreatedPaths }
              );
              if (metadataResult.repairableFiles > 0) {
                useMetadataRepairStore.getState().show(metadataResult);
              }
            } catch (error) {
              console.error('Failed to scan new prompt metadata:', error);
            }
          }
          handleSelectedPromptRemoval(previousIds, prompts.map((prompt) => prompt.id));
        } while (hasPendingReload && isActive);
      } catch (error) {
        if (!isActive) return;
        const message = error instanceof Error ? error.message : 'Failed to reload workspace';
        usePromptStore.getState().setError(message);
        console.error('Failed to reload prompts after workspace change:', error);
      } finally {
        isReloading = false;
      }
    };

    void source
      .start(workspace, (batch) => {
        if (batch.workspaceId === workspace.id) {
          void reload(batch);
        }
      })
      .then((stop) => {
        if (isActive) {
          stopWatching = stop;
        } else {
          stop();
        }
      })
      .catch((error) => {
        if (!isActive) return;
        const message = error instanceof Error ? error.message : 'Failed to watch workspace';
        usePromptStore.getState().setError(message);
        console.error('Failed to start workspace watcher:', error);
      });

    return () => {
      isActive = false;
      stopWatching?.();
    };
  }, [isAuthorized, isEnabled, workspace]);
}
