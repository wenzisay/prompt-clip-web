import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./PromptEditForm', () => ({
  PromptEditForm: ({ mode, promptId }: { mode: string; promptId: string | null }) => (
    <div data-testid="edit-form">{`${mode}:${promptId}`}</div>
  ),
}));
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Prompt } from '@/types/prompt';
import { PromptDetailPane } from './PromptDetailPane';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useFileStore } from '@/stores/fileStore';
import { useUIStore } from '@/stores/uiStore';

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

describe('PromptDetailPane (view mode)', () => {
  beforeEach(() => {
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({ workspace: null });
    const prompts = [createPrompt('a'), createPrompt('b')];
    usePromptStore.setState({ prompts, filteredPrompts: prompts });
    useUIStore.setState({
      isDetailOpen: true,
      selectedPromptId: 'a',
      detailMode: 'view',
      modalType: null,
    });
  });
  afterEach(() => {
    cleanup();
  });

  it('shows the selected prompt with header actions', () => {
    render(<PromptDetailPane />);

    expect(screen.getByRole('heading', { level: 1, name: 'Prompt a' })).toBeTruthy();
    expect(screen.getByText('编辑')).toBeTruthy();
    expect(screen.getByText('分享')).toBeTruthy();
    expect(screen.getByText('复制')).toBeTruthy();
  });

  it('returns to the grid and keeps the selected id', () => {
    render(<PromptDetailPane />);

    fireEvent.click(screen.getByLabelText('返回网格'));

    expect(useUIStore.getState().isDetailOpen).toBe(false);
    expect(useUIStore.getState().selectedPromptId).toBe('a');
  });

  it('opens share without leaving split view', () => {
    render(<PromptDetailPane />);

    fireEvent.click(screen.getByText('分享'));

    expect(useUIStore.getState().modalType).toBe('share');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });

  it('follows selection changes', async () => {
    render(<PromptDetailPane />);

    act(() => {
      useUIStore.getState().openPromptDetail('b');
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Prompt b' })).toBeTruthy();
  });

  it('falls back to the first prompt when the selected one no longer exists', () => {
    useUIStore.setState({ selectedPromptId: 'missing' });
    render(<PromptDetailPane />);

    expect(useUIStore.getState().selectedPromptId).toBe('a');
  });

  it('returns to the grid when the selected prompt is gone and the list is empty', () => {
    usePromptStore.setState({ prompts: [], filteredPrompts: [] });
    useUIStore.setState({ selectedPromptId: 'missing' });
    render(<PromptDetailPane />);

    expect(useUIStore.getState().isDetailOpen).toBe(false);
  });

  it('switches to the edit form from the edit button and on double-click', () => {
    render(<PromptDetailPane />);

    fireEvent.click(screen.getByText('编辑'));
    expect(screen.getByTestId('edit-form').textContent).toBe('edit:a');

    act(() => {
      useUIStore.getState().finishEdit();
    });
    fireEvent.dblClick(screen.getByTestId('prompt-content-view-body'));
    expect(screen.getByTestId('edit-form').textContent).toBe('edit:a');
  });

  it('shows the create form in create mode', () => {
    useUIStore.setState({ detailMode: 'create' });
    render(<PromptDetailPane />);

    expect(screen.getByTestId('edit-form').textContent).toBe('create:null');
  });
});
