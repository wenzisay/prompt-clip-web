import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Prompt } from '@/types/prompt';
import { DeleteConfirm } from './DeleteConfirm';
import { PromptService } from '@/services/promptService';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useFileStore } from '@/stores/fileStore';
import { useUIStore } from '@/stores/uiStore';

const WORKSPACE = { id: 'w', name: 'W', platform: 'web', handleKey: 'w' } as const;

function createPrompt(id: string): Prompt {
  return {
    id,
    title: `Prompt ${id}`,
    content: id,
    preview: id,
    isContentLoaded: true,
    tags: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    copyCount: 0,
    pinned: false,
    filePath: `${id}.md`,
  };
}

function setup(ids: string[], options: { viewing: string | null; deleting: string; open: boolean }) {
  const prompts = ids.map(createPrompt);
  usePromptStore.setState({
    prompts,
    filteredPrompts: prompts,
    filter: { searchQuery: '', tag: undefined, favoritesOnly: false, recentOnly: false },
  });
  useUIStore.setState({
    isDetailOpen: options.open,
    selectedPromptId: options.viewing,
    detailMode: 'view',
    modalType: 'delete',
    deletingPromptId: options.deleting,
  });
  render(<DeleteConfirm promptId={options.deleting} promptTitle={`Prompt ${options.deleting}`} />);
}

async function confirmDelete() {
  fireEvent.click(screen.getByRole('button', { name: '删除' }));
  await waitFor(() => expect(useUIStore.getState().modalType).toBeNull());
}

describe('DeleteConfirm selection after deletion', () => {
  beforeEach(() => {
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({ workspace: WORKSPACE });
    vi.spyOn(PromptService, 'deletePrompt').mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('selects the next prompt when deleting the one being viewed', async () => {
    setup(['a', 'b', 'c'], { viewing: 'b', deleting: 'b', open: true });
    await confirmDelete();
    expect(useUIStore.getState().selectedPromptId).toBe('c');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });

  it('selects the previous prompt when deleting the last one', async () => {
    setup(['a', 'b', 'c'], { viewing: 'c', deleting: 'c', open: true });
    await confirmDelete();
    expect(useUIStore.getState().selectedPromptId).toBe('b');
  });

  it('returns to the grid when the list becomes empty', async () => {
    setup(['a'], { viewing: 'a', deleting: 'a', open: true });
    await confirmDelete();
    expect(useUIStore.getState().isDetailOpen).toBe(false);
    expect(useUIStore.getState().selectedPromptId).toBeNull();
  });

  it('keeps the current prompt when deleting another one in split view', async () => {
    setup(['a', 'b', 'c'], { viewing: 'a', deleting: 'c', open: true });
    await confirmDelete();
    expect(useUIStore.getState().selectedPromptId).toBe('a');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });

  it('stays in the grid when deleting from the grid', async () => {
    setup(['a', 'b'], { viewing: 'a', deleting: 'a', open: false });
    await confirmDelete();
    expect(useUIStore.getState().isDetailOpen).toBe(false);
  });
});
