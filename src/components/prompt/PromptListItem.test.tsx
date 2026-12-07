import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Prompt } from '@/types/prompt';
import { PromptListItem } from './PromptListItem';
import { useSettingsStore } from '@/stores/settingsStore';
import { useFileStore } from '@/stores/fileStore';
import { useUIStore } from '@/stores/uiStore';
import { PROMPT_DRAG_MIME_TYPE } from '@/utils/promptDrag';

function createPrompt(overrides: Partial<Prompt> = {}): Prompt {
  return {
    id: 'p1',
    title: 'Prompt One',
    content: 'body',
    preview: 'preview text',
    isContentLoaded: true,
    tags: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    copyCount: 0,
    pinned: false,
    filePath: 'p1.md',
    ...overrides,
  };
}

describe('PromptListItem', () => {
  beforeEach(() => {
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({ workspace: null });
    useUIStore.setState({ modalType: null, isDetailOpen: true, selectedPromptId: 'p1' });
  });
  afterEach(() => {
    cleanup();
  });

  it('renders title and preview and marks the active item', () => {
    render(<PromptListItem prompt={createPrompt()} isActive onSelect={vi.fn()} />);

    expect(screen.getByText('Prompt One')).toBeTruthy();
    expect(screen.getByText('preview text')).toBeTruthy();
    expect(screen.getByTestId('prompt-list-item').getAttribute('aria-current')).toBe('true');
  });

  it('does not mark inactive items', () => {
    render(<PromptListItem prompt={createPrompt()} isActive={false} onSelect={vi.fn()} />);

    expect(screen.getByTestId('prompt-list-item').getAttribute('aria-current')).toBeNull();
  });

  it('calls onSelect with the prompt id when clicked', () => {
    const onSelect = vi.fn();
    render(<PromptListItem prompt={createPrompt()} isActive={false} onSelect={onSelect} />);

    fireEvent.click(screen.getByText('Prompt One'));

    expect(onSelect).toHaveBeenCalledWith('p1');
  });

  it('does not select when clicking the copy button', () => {
    const onSelect = vi.fn();
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<PromptListItem prompt={createPrompt()} isActive={false} onSelect={onSelect} />);

    fireEvent.click(screen.getByLabelText('复制 Prompt 内容'));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('shows menu actions without the batch select item', () => {
    const onSelect = vi.fn();
    render(<PromptListItem prompt={createPrompt()} isActive={false} onSelect={onSelect} />);

    fireEvent.click(screen.getByLabelText('更多操作'));

    expect(screen.getByText('收藏')).toBeTruthy();
    expect(screen.getByText('分享')).toBeTruthy();
    expect(screen.getByText('编辑')).toBeTruthy();
    expect(screen.getByText('删除')).toBeTruthy();
    expect(screen.queryByText('选择')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('opens share without changing the layout', () => {
    useUIStore.setState({ isDetailOpen: false, selectedPromptId: null });
    render(<PromptListItem prompt={createPrompt()} isActive={false} onSelect={vi.fn()} />);

    fireEvent.click(screen.getByLabelText('更多操作'));
    fireEvent.click(screen.getByText('分享'));

    const state = useUIStore.getState();
    expect(state.modalType).toBe('share');
    expect(state.selectedPromptId).toBe('p1');
    expect(state.isDetailOpen).toBe(false);
  });

  it('starts and clears drag payload when dragging a prompt list item', () => {
    useFileStore.setState({
      workspace: { id: 'ws-1', name: 'prompts', platform: 'desktop', path: '/workspace' },
    });
    render(<PromptListItem prompt={createPrompt()} isActive={false} onSelect={vi.fn()} />);

    const item = screen.getByTestId('prompt-list-item');
    expect(item.getAttribute('draggable')).toBe('true');

    const setData = vi.fn();
    fireEvent.dragStart(item, {
      dataTransfer: { effectAllowed: 'none', setData },
    });

    expect(useUIStore.getState().draggingPromptIds).toEqual(['p1']);
    expect(setData).toHaveBeenCalledWith(PROMPT_DRAG_MIME_TYPE, '["p1"]');

    fireEvent.dragEnd(item);
    expect(useUIStore.getState().draggingPromptIds).toEqual([]);
  });
});
