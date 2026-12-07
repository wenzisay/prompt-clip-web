import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Prompt } from '@/types/prompt';
import { PromptList } from './PromptList';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useFileStore } from '@/stores/fileStore';
import { useUIStore } from '@/stores/uiStore';

const scrollToIndexMock = vi.fn();

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    measureElement: () => undefined,
    scrollToIndex: scrollToIndexMock,
    getTotalSize: () => count * 92,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({ key: index, index, start: index * 92 })),
  }),
}));

function createPrompt(id: string): Prompt {
  return {
    id,
    title: `Prompt ${id}`,
    content: `body ${id}`,
    preview: `body ${id}`,
    isContentLoaded: true,
    tags: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    copyCount: 0,
    pinned: false,
    filePath: `${id}.md`,
  };
}

function setPrompts(ids: string[]) {
  const prompts = ids.map(createPrompt);
  usePromptStore.setState({
    prompts,
    filteredPrompts: prompts,
    filter: { searchQuery: '', tag: undefined, favoritesOnly: false, recentOnly: false },
    isLoading: false,
    error: null,
  });
}

describe('PromptList', () => {
  beforeEach(() => {
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({ workspace: null });
    useUIStore.setState({
      isDetailOpen: true,
      selectedPromptId: 'b',
      detailMode: 'view',
      modalType: null,
    });
  });
  afterEach(() => {
    cleanup();
  });

  it('renders every filtered prompt and highlights the selected one', () => {
    setPrompts(['a', 'b', 'c']);
    render(<PromptList />);

    const items = screen.getAllByTestId('prompt-list-item');
    expect(items).toHaveLength(3);
    expect(items[1].getAttribute('aria-current')).toBe('true');
    expect(items.filter((item) => item.getAttribute('aria-current') === 'true')).toHaveLength(1);
  });

  it('has no highlighted item when the selected prompt is filtered out', () => {
    setPrompts(['a', 'c']);
    render(<PromptList />);

    const items = screen.getAllByTestId('prompt-list-item');
    expect(items.some((item) => item.getAttribute('aria-current') === 'true')).toBe(false);
  });

  it('opens the clicked prompt in the detail pane', () => {
    setPrompts(['a', 'b', 'c']);
    render(<PromptList />);

    fireEvent.click(screen.getByText('Prompt c'));

    expect(useUIStore.getState().selectedPromptId).toBe('c');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });

  it('shows filter tabs and an empty hint when nothing matches', () => {
    setPrompts([]);
    render(<PromptList />);

    expect(screen.getByText('全部')).toBeTruthy();
    expect(screen.getByText('没有找到 Prompts')).toBeTruthy();
  });

  it('scrolls the selected item into view', () => {
    scrollToIndexMock.mockClear();
    setPrompts(['a', 'b', 'c']);
    render(<PromptList />);

    expect(scrollToIndexMock).toHaveBeenLastCalledWith(1, { align: 'auto' });

    act(() => {
      useUIStore.getState().openPromptDetail('c');
    });
    expect(scrollToIndexMock).toHaveBeenLastCalledWith(2, { align: 'auto' });
  });
});
