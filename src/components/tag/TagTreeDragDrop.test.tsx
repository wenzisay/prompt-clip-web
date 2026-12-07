import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prompt } from '@/types/prompt';
import { PromptService } from '@/services/promptService';
import { useFileStore } from '@/stores/fileStore';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useTagStore } from '@/stores/tagStore';
import { useUIStore } from '@/stores/uiStore';
import { PROMPT_DRAG_MIME_TYPE, serializeDraggedPromptIds } from '@/utils/promptDrag';
import { TagTree } from './TagTree';

function createPrompt(id: string, title: string, tags: string[]): Prompt {
  const now = new Date('2026-12-01T10:00:00Z');
  return {
    id,
    title,
    content: `content of ${title}`,
    preview: `preview of ${title}`,
    isContentLoaded: true,
    tags,
    createdAt: now,
    updatedAt: now,
    copyCount: 0,
    pinned: false,
    filePath: `${id}.md`,
  };
}

function createDataTransfer(promptIds: string[]) {
  const store = new Map<string, string>([
    [PROMPT_DRAG_MIME_TYPE, serializeDraggedPromptIds(promptIds)],
  ]);
  return {
    types: [PROMPT_DRAG_MIME_TYPE],
    dropEffect: 'none',
    getData: (type: string) => store.get(type) ?? '',
  };
}

describe('TagTree drag-and-drop tagging', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({
      workspace: { id: 'ws-1', name: 'prompts', platform: 'desktop', path: '/workspace' },
      workspaceName: 'prompts',
      isAuthorized: true,
    });
    useUIStore.setState({
      draggingPromptIds: [],
      toasts: [],
      selectedPromptIds: [],
    });
    const p1 = createPrompt('p1', '人像摄影', ['写作']);
    const p2 = createPrompt('p2', '产品设计', ['设计']);
    const p3 = createPrompt('p3', '代码审查', []);
    usePromptStore.setState({
      prompts: [p1, p2, p3],
      filteredPrompts: [p1, p2, p3],
      filter: {},
    });
    useTagStore.getState().setTags(['写作', '设计', '模型/生图']);
    useTagStore.setState({ pinnedTags: [] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('adds tag to a dropped prompt and shows a success toast', async () => {
    const updatedP1 = createPrompt('p1', '人像摄影', ['写作', '设计']);
    const addSpy = vi.spyOn(PromptService, 'addTagToPrompts').mockResolvedValue({
      normalizedTag: '设计',
      updatedPrompts: [updatedP1],
      skippedCount: 0,
      failedCount: 0,
    });

    useUIStore.getState().setDraggingPromptIds(['p1']);
    render(<TagTree />);

    const node = screen.getByTestId('tag-tree-node-all-设计');
    const dataTransfer = createDataTransfer(['p1']);

    fireEvent.dragEnter(node, { dataTransfer });
    fireEvent.dragOver(node, { dataTransfer });
    expect(node.getAttribute('data-drag-over')).toBe('true');

    fireEvent.drop(node, { dataTransfer });

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledOnce();
    });
    expect(addSpy.mock.calls[0][3]).toBe('设计');
    expect(usePromptStore.getState().prompts.find((item) => item.id === 'p1')?.tags).toEqual([
      '写作',
      '设计',
    ]);
    expect(useUIStore.getState().draggingPromptIds).toEqual([]);
    expect(useUIStore.getState().toasts[0]?.message).toBe('已添加标签 #设计');
  });

  it('supports batch tagging when multiple prompts are dragged onto a tag node', async () => {
    const updatedP1 = createPrompt('p1', '人像摄影', ['写作', '设计']);
    const updatedP3 = createPrompt('p3', '代码审查', ['设计']);
    const addSpy = vi.spyOn(PromptService, 'addTagToPrompts').mockResolvedValue({
      normalizedTag: '设计',
      updatedPrompts: [updatedP1, updatedP3],
      skippedCount: 1,
      failedCount: 0,
    });

    useUIStore.getState().setDraggingPromptIds(['p1', 'p2', 'p3']);
    render(<TagTree />);

    const node = screen.getByTestId('tag-tree-node-all-设计');
    const dataTransfer = createDataTransfer(['p1', 'p2', 'p3']);

    fireEvent.dragEnter(node, { dataTransfer });
    expect(screen.getByTestId('tag-drop-badge').textContent).toContain('3');

    fireEvent.drop(node, { dataTransfer });

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledOnce();
    });
    expect(useUIStore.getState().toasts[0]?.message).toBe('已为 2 条笔记添加标签 #设计');
  });

  it('shows an info toast when the dropped prompt already has the tag', async () => {
    vi.spyOn(PromptService, 'addTagToPrompts').mockResolvedValue({
      normalizedTag: '设计',
      updatedPrompts: [],
      skippedCount: 1,
      failedCount: 0,
    });

    useUIStore.getState().setDraggingPromptIds(['p2']);
    render(<TagTree />);

    const node = screen.getByTestId('tag-tree-node-all-设计');
    fireEvent.drop(node, { dataTransfer: createDataTransfer(['p2']) });

    await waitFor(() => {
      expect(useUIStore.getState().toasts[0]?.message).toBe('已有标签 #设计');
    });
    expect(useUIStore.getState().toasts[0]?.type).toBe('info');
  });

  it('auto-expands a collapsed parent tag when hovering with a dragged prompt', () => {
    vi.useFakeTimers();
    useUIStore.getState().setDraggingPromptIds(['p1']);
    render(<TagTree />);

    expect(screen.queryByTestId('tag-tree-node-all-模型/生图')).toBeNull();

    const parentNode = screen.getByTestId('tag-tree-node-all-模型');
    fireEvent.dragEnter(parentNode, { dataTransfer: createDataTransfer(['p1']) });

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(screen.getByTestId('tag-tree-node-all-模型/生图')).toBeTruthy();
  });
});
