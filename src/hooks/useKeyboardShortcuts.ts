/**
 * 键盘快捷键 Hook
 */

import { useEffect } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { usePromptStore } from '@/stores/promptStore';
import { getAdjacentPromptId } from '@/utils/promptNavigation';

/** 焦点是否在可输入的元素里（输入框、文本框、可编辑区域） */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const ui = useUIStore.getState();
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
      const { setFilter } = usePromptStore.getState();

      // Cmd+K: 打开命令面板
      if (cmdOrCtrl && e.key === 'k') {
        e.preventDefault();
        if (ui.isCommandPaletteOpen) {
          ui.closeCommandPalette();
        } else {
          ui.openCommandPalette();
        }
        return;
      }

      // Cmd+N: 新建 Prompt（编辑中有改动会先确认）
      if (cmdOrCtrl && e.key === 'n') {
        e.preventDefault();
        ui.closeModal();
        ui.requestLeaveEdit(ui.startCreatePrompt);
        return;
      }

      // Cmd+S: 编辑/新建态保存
      if (cmdOrCtrl && e.key === 's') {
        if (ui.isDetailOpen && ui.detailMode !== 'view' && !ui.modalType && !ui.pendingLeaveAction) {
          e.preventDefault();
          void ui.editorSaveHandler?.();
        }
        return;
      }

      // ESC: 关闭命令面板/模态框/确认框 → 退出编辑 → 回到网格
      if (e.key === 'Escape') {
        if (ui.isCommandPaletteOpen) {
          ui.closeCommandPalette();
          return;
        }

        if (ui.modalType) {
          ui.closeModal();
          return;
        }

        if (ui.pendingLeaveAction) {
          void ui.resolvePendingLeave('cancel');
          return;
        }

        // 输入框、编辑器斜杠菜单等已经自己处理了 Esc
        if (e.defaultPrevented) return;

        if (ui.isDetailOpen && ui.detailMode !== 'view') {
          ui.requestLeaveEdit(() => undefined);
          return;
        }

        if (ui.isDetailOpen) {
          ui.closeDetail();
          return;
        }
      }

      // ↑/↓: 两栏只读态切换上一条/下一条
      if (
        (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
        !e.defaultPrevented &&
        !cmdOrCtrl &&
        !e.altKey &&
        !e.shiftKey &&
        ui.isDetailOpen &&
        ui.detailMode === 'view' &&
        !ui.modalType &&
        !ui.isCommandPaletteOpen &&
        !isEditableTarget(e.target)
      ) {
        const ids = usePromptStore.getState().filteredPrompts.map((prompt) => prompt.id);
        const nextId = getAdjacentPromptId(ids, ui.selectedPromptId, e.key === 'ArrowDown' ? 1 : -1);
        if (nextId) {
          e.preventDefault();
          if (nextId !== ui.selectedPromptId) {
            ui.openPromptDetail(nextId);
          }
        }
        return;
      }

      // Cmd+1: 全部
      if (cmdOrCtrl && e.key === '1') {
        e.preventDefault();
        setFilter({ favoritesOnly: false, recentOnly: false, tag: undefined });
        return;
      }

      // Cmd+2: 最近
      if (cmdOrCtrl && e.key === '2') {
        e.preventDefault();
        setFilter({ favoritesOnly: false, recentOnly: true, tag: undefined });
        return;
      }

      // Cmd+3: 收藏
      if (cmdOrCtrl && e.key === '3') {
        e.preventDefault();
        setFilter({ favoritesOnly: true, recentOnly: false, tag: undefined });
        return;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}
