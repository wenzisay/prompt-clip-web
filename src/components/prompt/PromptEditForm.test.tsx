import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUIStore } from '@/stores/uiStore';
import { useFileStore } from '@/stores/fileStore';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { PromptService } from '@/services/promptService';
import type { Prompt } from '@/types/prompt';
import { PromptEditForm } from './PromptEditForm';

vi.mock('@/components/markdown/MarkdownLiveEditor', () => ({
  MarkdownLiveEditor: ({
    value,
    onChange,
    ariaLabel,
    toolbarEnd,
  }: {
    value: string;
    onChange: (value: string) => void;
    ariaLabel: string;
    toolbarEnd?: ReactNode;
  }) => (
    <div>
      {toolbarEnd}
      <textarea
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  ),
}));

const WORKSPACE = { id: 'workspace', name: 'Workspace', platform: 'web', handleKey: 'workspace' } as const;

function createPrompt(id: string, content: string): Prompt {
  return {
    id,
    title: `Prompt ${id}`,
    content,
    preview: content,
    isContentLoaded: true,
    tags: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    copyCount: 0,
    pinned: false,
    filePath: `${id}.md`,
  };
}

function setPrompts(prompts: Prompt[]) {
  usePromptStore.setState({ prompts, filteredPrompts: prompts });
}

async function findEditor() {
  return (await screen.findByRole('textbox', { name: /content/i })) as HTMLTextAreaElement;
}

describe('PromptEditForm', () => {
  beforeEach(() => {
    localStorage.removeItem('promptclip-settings');
    useUIStore.setState({
      modalType: null,
      selectedPromptId: null,
      isDetailOpen: true,
      detailMode: 'edit',
      isEditorDirty: false,
      editorSaveHandler: null,
      pendingLeaveAction: null,
    });
    useSettingsStore.setState({
      locale: 'en-US',
      historySettings: { enabled: false, retentionDays: 30 },
      shareAuthorName: '',
    });
    useFileStore.setState({ workspace: null });
    usePromptStore.setState({
      prompts: [],
      filteredPrompts: [],
      filter: { searchQuery: '', tag: undefined, favoritesOnly: false, recentOnly: false },
      isLoading: false,
      error: null,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens prompt content in live edit mode by default', async () => {
    render(<PromptEditForm mode="create" promptId={null} onSaved={vi.fn()} onCancel={vi.fn()} />);

    const liveButton = await screen.findByRole('button', { name: 'Live Preview' });
    expect(liveButton.getAttribute('data-mode')).toBe('live');
    expect(liveButton.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows title length counter only when approaching the 120-char limit', () => {
    render(<PromptEditForm mode="create" promptId={null} onSaved={vi.fn()} onCancel={vi.fn()} />);
    const titleInput = screen.getByLabelText(/Title/);

    fireEvent.change(titleInput, { target: { value: 'Short title' } });
    expect(screen.queryByText(/\/120$/)).toBeNull();

    fireEvent.change(titleInput, { target: { value: 'a'.repeat(100) } });
    expect(screen.getByText('100/120')).toBeTruthy();
  });

  it('keeps current edit content when another prompt is patched in the store', async () => {
    const editingPrompt = createPrompt('editing', '原始正文');
    const otherPrompt = createPrompt('other', '其它正文');
    setPrompts([editingPrompt, otherPrompt]);

    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);

    const editor = await findEditor();
    fireEvent.change(editor, { target: { value: '正在输入的正文' } });
    setPrompts([editingPrompt, { ...otherPrompt, content: '后台补全的其它正文' }]);

    expect(editor.value).toBe('正在输入的正文');
  });

  it('keeps current edit content when the edited prompt is patched in the store', async () => {
    const editingPrompt = createPrompt('editing', '原始正文');
    setPrompts([editingPrompt]);

    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);

    const editor = await findEditor();
    fireEvent.change(editor, { target: { value: '正在输入的正文' } });
    setPrompts([{ ...editingPrompt, copyCount: 1 }]);

    expect(editor.value).toBe('正在输入的正文');
  });

  it('does not overwrite user input when lazy content finishes loading', async () => {
    const editingPrompt = { ...createPrompt('editing', ''), isContentLoaded: false };
    const fullPrompt = { ...editingPrompt, content: '后台加载完成的正文', isContentLoaded: true };
    let resolveContent: (prompt: Prompt) => void = () => undefined;
    const ensureContentSpy = vi.spyOn(PromptService, 'ensureContent').mockReturnValue(
      new Promise<Prompt>((resolve) => {
        resolveContent = resolve;
      })
    );
    useFileStore.setState({ workspace: WORKSPACE });
    setPrompts([editingPrompt]);

    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);

    const editor = await findEditor();
    fireEvent.change(editor, { target: { value: '用户抢先输入的正文' } });
    resolveContent(fullPrompt);
    await waitFor(() => {
      expect(ensureContentSpy).toHaveBeenCalledTimes(1);
    });

    expect(editor.value).toBe('用户抢先输入的正文');
  });

  it('fills lazy content and stays clean when the user has not typed', async () => {
    const editingPrompt = { ...createPrompt('editing', ''), isContentLoaded: false };
    const fullPrompt = { ...editingPrompt, content: '后台加载完成的正文', isContentLoaded: true };
    vi.spyOn(PromptService, 'ensureContent').mockResolvedValue(fullPrompt);
    useFileStore.setState({ workspace: WORKSPACE });
    setPrompts([editingPrompt]);

    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);

    const editor = await findEditor();
    await waitFor(() => {
      expect(editor.value).toBe('后台加载完成的正文');
    });
    expect(useUIStore.getState().isEditorDirty).toBe(false);
  });

  it('reports dirty state to the store when the draft changes', async () => {
    setPrompts([createPrompt('editing', '原始正文')]);
    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);
    expect(useUIStore.getState().isEditorDirty).toBe(false);
    expect(useUIStore.getState().editorSaveHandler).not.toBeNull();

    fireEvent.change(await findEditor(), { target: { value: '改过的正文' } });
    expect(useUIStore.getState().isEditorDirty).toBe(true);

    fireEvent.change(await findEditor(), { target: { value: '原始正文' } });
    expect(useUIStore.getState().isEditorDirty).toBe(false);
  });

  it('clears the save handler and dirty flag on unmount', async () => {
    setPrompts([createPrompt('editing', '原始正文')]);
    const { unmount } = render(
      <PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />
    );
    fireEvent.change(await findEditor(), { target: { value: '改过的正文' } });

    unmount();

    expect(useUIStore.getState().editorSaveHandler).toBeNull();
    expect(useUIStore.getState().isEditorDirty).toBe(false);
  });

  it('saves edits once and reports the saved prompt', async () => {
    const editingPrompt = createPrompt('editing', '原始正文');
    const saved = { ...editingPrompt, content: '新正文' };
    const updateSpy = vi.spyOn(PromptService, 'updatePrompt').mockResolvedValue(saved);
    useFileStore.setState({ workspace: WORKSPACE });
    setPrompts([editingPrompt]);
    const onSaved = vi.fn();

    render(<PromptEditForm mode="edit" promptId="editing" onSaved={onSaved} onCancel={vi.fn()} />);
    fireEvent.change(await findEditor(), { target: { value: '新正文' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy.mock.calls[0][3]).toMatchObject({ content: '新正文', title: 'Prompt editing' });
    expect(usePromptStore.getState().prompts[0].content).toBe('新正文');
    expect(useUIStore.getState().isEditorDirty).toBe(false);
  });

  it('replaces the prompt in the store when renaming changes its id', async () => {
    const editingPrompt = createPrompt('old', '正文');
    const renamed = { ...editingPrompt, id: 'new', title: 'Renamed' };
    vi.spyOn(PromptService, 'updatePrompt').mockResolvedValue(renamed);
    useFileStore.setState({ workspace: WORKSPACE });
    setPrompts([editingPrompt]);
    const onSaved = vi.fn();

    render(<PromptEditForm mode="edit" promptId="old" onSaved={onSaved} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Renamed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(renamed));
    expect(usePromptStore.getState().prompts.map((prompt) => prompt.id)).toEqual(['new']);
  });

  it('shows a validation error and does not save an empty title', async () => {
    const updateSpy = vi.spyOn(PromptService, 'updatePrompt');
    useFileStore.setState({ workspace: WORKSPACE });
    setPrompts([createPrompt('editing', '正文')]);
    const onSaved = vi.fn();

    render(<PromptEditForm mode="edit" promptId="editing" onSaved={onSaved} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Title/), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter a title')).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('save handler returns false when validation fails', async () => {
    setPrompts([createPrompt('editing', '正文')]);
    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Title/), { target: { value: '' } });

    const result = await useUIStore.getState().editorSaveHandler?.();

    expect(result).toBe(false);
  });

  it('creates a prompt with the active tag preselected', async () => {
    const created = createPrompt('created', '新内容');
    const createSpy = vi.spyOn(PromptService, 'createPrompt').mockResolvedValue(created);
    useFileStore.setState({ workspace: WORKSPACE });
    usePromptStore.setState({
      filter: { searchQuery: '', tag: '#writing', favoritesOnly: false, recentOnly: false },
    });
    const onSaved = vi.fn();

    render(<PromptEditForm mode="create" promptId={null} onSaved={onSaved} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Created' } });
    fireEvent.change(await findEditor(), { target: { value: '新内容' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created));
    expect(createSpy.mock.calls[0][2]).toEqual({
      title: 'Created',
      content: '新内容',
      tags: ['#writing'],
    });
    expect(usePromptStore.getState().prompts.some((prompt) => prompt.id === 'created')).toBe(true);
  });

  it('calls onCancel from the cancel button', () => {
    const onCancel = vi.fn();
    render(<PromptEditForm mode="create" promptId={null} onSaved={vi.fn()} onCancel={onCancel} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('keeps the draft and blocks saving when the source file is deleted', async () => {
    const editingPrompt = createPrompt('editing', '原始正文');
    setPrompts([editingPrompt]);
    render(<PromptEditForm mode="edit" promptId="editing" onSaved={vi.fn()} onCancel={vi.fn()} />);
    const editor = await findEditor();
    fireEvent.change(editor, { target: { value: '没保存的正文' } });

    act(() => {
      setPrompts([]);
    });

    expect(screen.getByRole('alert').textContent).toContain('source file was deleted');
    expect(editor.value).toBe('没保存的正文');
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    expect(await useUIStore.getState().editorSaveHandler?.()).toBe(false);
  });
});
