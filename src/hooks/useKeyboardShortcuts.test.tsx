import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { Prompt } from '@/types/prompt';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { usePromptStore } from '@/stores/promptStore';
import { useUIStore } from '@/stores/uiStore';

function createPrompt(id: string): Prompt {
  return {
    id,
    title: id,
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

function Harness() {
  useKeyboardShortcuts();
  return <input aria-label="search" />;
}

function press(key: string, target: Element = document.body, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(target, { key, ...init });
}

describe('useKeyboardShortcuts', () => {
  beforeEach(() => {
    const prompts = ['a', 'b', 'c'].map(createPrompt);
    usePromptStore.setState({ prompts, filteredPrompts: prompts });
    useUIStore.setState({
      isDetailOpen: true,
      selectedPromptId: 'b',
      detailMode: 'view',
      modalType: null,
      isCommandPaletteOpen: false,
      createOrigin: null,
      isEditorDirty: false,
      editorSaveHandler: null,
      pendingLeaveAction: null,
    });
  });
  afterEach(() => {
    cleanup();
  });

  it('moves selection with arrow keys in split view', () => {
    render(<Harness />);

    press('ArrowDown');
    expect(useUIStore.getState().selectedPromptId).toBe('c');

    press('ArrowDown');
    expect(useUIStore.getState().selectedPromptId).toBe('c');

    press('ArrowUp');
    press('ArrowUp');
    expect(useUIStore.getState().selectedPromptId).toBe('a');
  });

  it('selects the first item when the current one is filtered out', () => {
    useUIStore.setState({ selectedPromptId: 'gone' });
    render(<Harness />);

    press('ArrowDown');
    expect(useUIStore.getState().selectedPromptId).toBe('a');
  });

  it('ignores arrow keys while typing in an input', () => {
    const { getByLabelText } = render(<Harness />);

    press('ArrowDown', getByLabelText('search'));
    expect(useUIStore.getState().selectedPromptId).toBe('b');
  });

  it('ignores arrow keys in grid mode and while editing', () => {
    useUIStore.setState({ isDetailOpen: false });
    render(<Harness />);
    press('ArrowDown');
    expect(useUIStore.getState().selectedPromptId).toBe('b');

    useUIStore.setState({ isDetailOpen: true, detailMode: 'edit' });
    press('ArrowDown');
    expect(useUIStore.getState().selectedPromptId).toBe('b');
  });

  it('returns to the grid on Escape in view mode', () => {
    render(<Harness />);

    press('Escape');
    expect(useUIStore.getState().isDetailOpen).toBe(false);
  });

  it('Escape in edit mode leaves editing instead of the split view', () => {
    useUIStore.setState({ detailMode: 'edit' });
    render(<Harness />);

    press('Escape');
    expect(useUIStore.getState().detailMode).toBe('view');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });

  it('Escape with unsaved changes asks for confirmation, a second Escape cancels it', () => {
    useUIStore.setState({ detailMode: 'edit', isEditorDirty: true });
    render(<Harness />);

    press('Escape');
    expect(useUIStore.getState().pendingLeaveAction).not.toBeNull();
    expect(useUIStore.getState().detailMode).toBe('edit');

    press('Escape');
    expect(useUIStore.getState().pendingLeaveAction).toBeNull();
    expect(useUIStore.getState().detailMode).toBe('edit');
  });

  it('ignores Escape already handled by an inner control', () => {
    useUIStore.setState({ detailMode: 'edit' });
    const { getByLabelText } = render(<Harness />);
    const input = getByLabelText('search');
    input.addEventListener('keydown', (event) => event.preventDefault());

    press('Escape', input);
    expect(useUIStore.getState().detailMode).toBe('edit');
  });

  it('Ctrl+S saves in edit mode only', () => {
    const save = vi.fn().mockResolvedValue(true);
    useUIStore.setState({ detailMode: 'edit', editorSaveHandler: save });
    render(<Harness />);

    press('s', document.body, { ctrlKey: true });
    expect(save).toHaveBeenCalledTimes(1);

    useUIStore.setState({ detailMode: 'view' });
    press('s', document.body, { ctrlKey: true });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('Ctrl+N starts creating a prompt', () => {
    useUIStore.setState({ isDetailOpen: false });
    render(<Harness />);

    press('n', document.body, { ctrlKey: true });
    expect(useUIStore.getState().detailMode).toBe('create');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });
});
