/**
 * UI 状态管理
 */

import { create } from 'zustand';
import type { DetailMode, ModalType, SettingsTab, Toast } from '@/types/ui';

export type AppSection = 'prompts' | 'skills';

/** 进入新建前的布局状态，取消新建时恢复 */
export interface CreateOrigin {
  isDetailOpen: boolean;
  selectedPromptId: string | null;
}

interface UIState {
  /** 当前资产管理分区 */
  appSection: AppSection;
  /** 两栏详情是否打开（false = 网格） */
  isDetailOpen: boolean;
  /** 当前选中的 Prompt ID */
  selectedPromptId: string | null;
  /** 详情区模式 */
  detailMode: DetailMode;
  /** 新建前的状态 */
  createOrigin: CreateOrigin | null;
  /** 批量选中的 Prompt IDs */
  selectedPromptIds: string[];
  /** 当前正在拖拽打标的 Prompt IDs（兼作 WKWebView dragover 阶段的回退源） */
  draggingPromptIds: string[];

  /** 当前打开的模态框类型 */
  modalType: ModalType;
  /** 打开设置弹窗时默认激活的标签页 */
  settingsInitialTab: SettingsTab;
  /** 待删除的 Prompt ID */
  deletingPromptId: string | null;
  /** 命令面板是否打开 */
  isCommandPaletteOpen: boolean;
  /** 是否正在加载 */
  isLoading: boolean;

  /** Toast 消息列表 */
  toasts: Toast[];

  /** 选中的 Prompt（兼容入口：id → 打开详情；null → 按删除规则处理） */
  setSelectedPrompt: (promptId: string | null) => void;
  /** 进入两栏只读详情 */
  openPromptDetail: (promptId: string) => void;
  /** 回到网格（保留 selectedPromptId，用于网格滚回） */
  closeDetail: () => void;
  /** 进入两栏编辑态 */
  startEditPrompt: (promptId: string) => void;
  /** 进入两栏新建态 */
  startCreatePrompt: () => void;
  /** 结束编辑/新建；传入保存后的 id 则选中它 */
  finishEdit: (savedPromptId?: string) => void;
  /** 当前条被移除后：有邻居选邻居，否则回网格 */
  selectAfterRemoval: (neighborId: string | null) => void;
  /** 打开分享弹窗（不改变网格/两栏布局） */
  openShareModal: (promptId: string) => void;

  /** 编辑表单是否有未保存修改 */
  isEditorDirty: boolean;
  setEditorDirty: (dirty: boolean) => void;
  /** 编辑表单注册的保存函数，返回是否保存成功 */
  editorSaveHandler: (() => Promise<boolean>) | null;
  setEditorSaveHandler: (handler: (() => Promise<boolean>) | null) => void;
  /** 等待用户确认（保存/不保存/取消）后执行的离开动作 */
  pendingLeaveAction: (() => void) | null;
  /**
   * 离开编辑/新建态前的统一入口：
   * 只读态直接执行；无改动先退出编辑再执行；有改动则挂起，等确认框处理。
   */
  requestLeaveEdit: (action: () => void) => void;
  /** 处理未保存确认框的选择 */
  resolvePendingLeave: (choice: 'save' | 'discard' | 'cancel') => Promise<void>;
  /** 批量选择 */
  toggleSelectPrompt: (promptId: string) => void;
  /** 清除选择 */
  clearSelection: () => void;
  /** 全选/取消全选 */
  toggleSelectAll: (promptIds: string[]) => void;
  /** 设置正在拖拽的 Prompt IDs */
  setDraggingPromptIds: (promptIds: string[]) => void;
  /** 清空拖拽状态 */
  clearDraggingPromptIds: () => void;

  /** 打开模态框 */
  openModal: (type: ModalType, promptId?: string) => void;
  /** 打开设置弹窗并指定默认标签页 */
  openSettingsModal: (tab?: SettingsTab) => void;
  /** 关闭模态框 */
  closeModal: () => void;

  /** 打开命令面板 */
  openCommandPalette: () => void;
  /** 关闭命令面板 */
  closeCommandPalette: () => void;

  /** 添加 Toast */
  addToast: (toast: Omit<Toast, 'id'>) => void;
  /** 移除 Toast */
  removeToast: (id: string) => void;

  /** 设置加载状态 */
  setLoading: (loading: boolean) => void;
  /** 切换 Prompt / Skill 管理分区 */
  setAppSection: (section: AppSection) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  appSection: 'prompts',
  isDetailOpen: false,
  selectedPromptId: null,
  detailMode: 'view',
  createOrigin: null,
  selectedPromptIds: [],
  draggingPromptIds: [],
  modalType: null,
  settingsInitialTab: 'general',
  deletingPromptId: null,
  isCommandPaletteOpen: false,
  isLoading: false,
  toasts: [],

  setSelectedPrompt: (promptId) => {
    if (promptId === null) {
      get().selectAfterRemoval(null);
      return;
    }
    get().openPromptDetail(promptId);
  },

  openPromptDetail: (promptId) => {
    set({
      isDetailOpen: true,
      selectedPromptId: promptId,
      detailMode: 'view',
      createOrigin: null,
    });
  },

  closeDetail: () => {
    set({ isDetailOpen: false, detailMode: 'view', createOrigin: null });
  },

  startEditPrompt: (promptId) => {
    set({
      isDetailOpen: true,
      selectedPromptId: promptId,
      detailMode: 'edit',
      createOrigin: null,
    });
  },

  startCreatePrompt: () => {
    const { isDetailOpen, selectedPromptId, detailMode, createOrigin } = get();
    set({
      // 已在新建中则保留最初的来源
      createOrigin:
        detailMode === 'create' && createOrigin
          ? createOrigin
          : { isDetailOpen, selectedPromptId },
      isDetailOpen: true,
      detailMode: 'create',
    });
  },

  finishEdit: (savedPromptId) => {
    const { detailMode, createOrigin, selectedPromptId } = get();
    if (savedPromptId) {
      get().openPromptDetail(savedPromptId);
      return;
    }
    if (detailMode === 'create') {
      const origin = createOrigin ?? { isDetailOpen: false, selectedPromptId };
      set({
        isDetailOpen: origin.isDetailOpen,
        selectedPromptId: origin.selectedPromptId,
        detailMode: 'view',
        createOrigin: null,
      });
      return;
    }
    set({ detailMode: 'view', createOrigin: null });
  },

  selectAfterRemoval: (neighborId) => {
    if (neighborId) {
      get().openPromptDetail(neighborId);
      return;
    }
    set({
      isDetailOpen: false,
      selectedPromptId: null,
      detailMode: 'view',
      createOrigin: null,
    });
  },

  openShareModal: (promptId) => {
    set({ selectedPromptId: promptId, modalType: 'share', deletingPromptId: null });
  },

  isEditorDirty: false,
  setEditorDirty: (isEditorDirty) => {
    set({ isEditorDirty });
  },

  editorSaveHandler: null,
  setEditorSaveHandler: (editorSaveHandler) => {
    set({ editorSaveHandler });
  },

  pendingLeaveAction: null,
  requestLeaveEdit: (action) => {
    const { detailMode, isEditorDirty } = get();
    if (detailMode === 'view') {
      action();
      return;
    }
    if (!isEditorDirty) {
      get().finishEdit();
      action();
      return;
    }
    set({ pendingLeaveAction: action });
  },

  resolvePendingLeave: async (choice) => {
    const action = get().pendingLeaveAction;
    if (!action || choice === 'cancel') {
      set({ pendingLeaveAction: null });
      return;
    }
    if (choice === 'discard') {
      set({ pendingLeaveAction: null, isEditorDirty: false });
      get().finishEdit();
      action();
      return;
    }
    // save：保存成功时表单自己会 finishEdit(savedId)
    const handler = get().editorSaveHandler;
    const saved = handler ? await handler() : false;
    set({ pendingLeaveAction: null });
    if (saved) {
      action();
    }
  },

  toggleSelectPrompt: (promptId) => {
    set((state) => {
      const isSelected = state.selectedPromptIds.includes(promptId);
      return {
        selectedPromptIds: isSelected
          ? state.selectedPromptIds.filter((id) => id !== promptId)
          : [...state.selectedPromptIds, promptId],
      };
    });
  },

  clearSelection: () => {
    set({ selectedPromptIds: [] });
  },

  toggleSelectAll: (promptIds) => {
    set((state) => {
      const allSelected =
        promptIds.length > 0 &&
        promptIds.every((id) => state.selectedPromptIds.includes(id));

      return {
        selectedPromptIds: allSelected ? [] : [...promptIds],
      };
    });
  },

  setDraggingPromptIds: (promptIds) => {
    set({ draggingPromptIds: Array.from(new Set(promptIds.filter(Boolean))) });
  },

  clearDraggingPromptIds: () => {
    set({ draggingPromptIds: [] });
  },

  openModal: (type, promptId) => {
    set({
      modalType: type,
      settingsInitialTab: type === 'settings' ? 'general' : get().settingsInitialTab,
      deletingPromptId: type === 'delete' && promptId ? promptId : null,
    });
  },

  openSettingsModal: (tab = 'general') => {
    set({
      modalType: 'settings',
      settingsInitialTab: tab,
      deletingPromptId: null,
    });
  },

  closeModal: () => {
    set({ modalType: null, settingsInitialTab: 'general', deletingPromptId: null });
  },

  openCommandPalette: () => {
    set({ isCommandPaletteOpen: true });
  },

  closeCommandPalette: () => {
    set({ isCommandPaletteOpen: false });
  },

  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    const newToast: Toast = {
      ...toast,
      id,
    };

    set((state) => ({
      toasts: [...state.toasts, newToast],
    }));

    // 自动移除
    if (toast.duration > 0) {
      setTimeout(() => {
        get().removeToast(id);
      }, toast.duration);
    }
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  setLoading: (isLoading) => {
    set({ isLoading });
  },

  setAppSection: (appSection) => {
    set({ appSection });
  },
}));
