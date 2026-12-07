import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUIStore } from './uiStore';

function resetStore() {
  useUIStore.setState({
    isDetailOpen: false,
    selectedPromptId: null,
    detailMode: 'view',
    createOrigin: null,
    modalType: null,
    isEditorDirty: false,
    editorSaveHandler: null,
    pendingLeaveAction: null,
  });
}

describe('uiStore detail navigation', () => {
  beforeEach(resetStore);

  it('openPromptDetail enters split view in view mode', () => {
    useUIStore.getState().openPromptDetail('a');
    const state = useUIStore.getState();
    expect(state.isDetailOpen).toBe(true);
    expect(state.selectedPromptId).toBe('a');
    expect(state.detailMode).toBe('view');
  });

  it('closeDetail returns to grid but keeps the selected id', () => {
    useUIStore.getState().openPromptDetail('a');
    useUIStore.getState().closeDetail();
    const state = useUIStore.getState();
    expect(state.isDetailOpen).toBe(false);
    expect(state.selectedPromptId).toBe('a');
  });

  it('startEditPrompt enters edit mode and finishEdit goes back to view', () => {
    useUIStore.getState().startEditPrompt('a');
    expect(useUIStore.getState().detailMode).toBe('edit');
    expect(useUIStore.getState().isDetailOpen).toBe(true);

    useUIStore.getState().finishEdit();
    expect(useUIStore.getState().detailMode).toBe('view');
    expect(useUIStore.getState().selectedPromptId).toBe('a');
  });

  it('finishEdit with a new id follows the renamed prompt', () => {
    useUIStore.getState().startEditPrompt('old');
    useUIStore.getState().finishEdit('new');
    expect(useUIStore.getState().selectedPromptId).toBe('new');
    expect(useUIStore.getState().detailMode).toBe('view');
  });

  it('cancelling create from the grid returns to the grid', () => {
    useUIStore.getState().startCreatePrompt();
    expect(useUIStore.getState().isDetailOpen).toBe(true);
    expect(useUIStore.getState().detailMode).toBe('create');

    useUIStore.getState().finishEdit();
    expect(useUIStore.getState().isDetailOpen).toBe(false);
    expect(useUIStore.getState().detailMode).toBe('view');
  });

  it('cancelling create from split view returns to the previous prompt', () => {
    useUIStore.getState().openPromptDetail('x');
    useUIStore.getState().startCreatePrompt();
    useUIStore.getState().finishEdit();
    const state = useUIStore.getState();
    expect(state.isDetailOpen).toBe(true);
    expect(state.selectedPromptId).toBe('x');
    expect(state.detailMode).toBe('view');
  });

  it('saving a new prompt selects it', () => {
    useUIStore.getState().startCreatePrompt();
    useUIStore.getState().finishEdit('new');
    const state = useUIStore.getState();
    expect(state.isDetailOpen).toBe(true);
    expect(state.selectedPromptId).toBe('new');
    expect(state.detailMode).toBe('view');
  });

  it('selectAfterRemoval selects the neighbor or returns to the grid', () => {
    useUIStore.getState().openPromptDetail('a');
    useUIStore.getState().selectAfterRemoval('b');
    expect(useUIStore.getState().selectedPromptId).toBe('b');
    expect(useUIStore.getState().isDetailOpen).toBe(true);

    useUIStore.getState().selectAfterRemoval(null);
    expect(useUIStore.getState().selectedPromptId).toBeNull();
    expect(useUIStore.getState().isDetailOpen).toBe(false);
  });

  it('setSelectedPrompt keeps working as a compatibility entry', () => {
    useUIStore.getState().setSelectedPrompt('a');
    expect(useUIStore.getState().isDetailOpen).toBe(true);
    expect(useUIStore.getState().detailMode).toBe('view');

    useUIStore.getState().setSelectedPrompt(null);
    expect(useUIStore.getState().isDetailOpen).toBe(false);
    expect(useUIStore.getState().selectedPromptId).toBeNull();
  });
});

describe('uiStore unsaved-changes guard', () => {
  beforeEach(resetStore);

  it('runs the action immediately in view mode', () => {
    const action = vi.fn();
    useUIStore.getState().openPromptDetail('a');
    useUIStore.getState().requestLeaveEdit(action);
    expect(action).toHaveBeenCalledTimes(1);
    expect(useUIStore.getState().pendingLeaveAction).toBeNull();
  });

  it('leaves edit mode and runs the action when there are no changes', () => {
    const action = vi.fn();
    useUIStore.getState().startEditPrompt('a');
    useUIStore.getState().requestLeaveEdit(action);
    expect(action).toHaveBeenCalledTimes(1);
    expect(useUIStore.getState().detailMode).toBe('view');
  });

  it('holds the action when there are unsaved changes', () => {
    const action = vi.fn();
    useUIStore.getState().startEditPrompt('a');
    useUIStore.getState().setEditorDirty(true);
    useUIStore.getState().requestLeaveEdit(action);
    expect(action).not.toHaveBeenCalled();
    expect(useUIStore.getState().pendingLeaveAction).toBe(action);
  });

  it('cancel keeps editing and drops the action', async () => {
    const action = vi.fn();
    useUIStore.getState().startEditPrompt('a');
    useUIStore.getState().setEditorDirty(true);
    useUIStore.getState().requestLeaveEdit(action);
    await useUIStore.getState().resolvePendingLeave('cancel');
    expect(action).not.toHaveBeenCalled();
    expect(useUIStore.getState().pendingLeaveAction).toBeNull();
    expect(useUIStore.getState().detailMode).toBe('edit');
  });

  it('discard leaves edit mode and runs the action', async () => {
    useUIStore.getState().startEditPrompt('a');
    useUIStore.getState().setEditorDirty(true);
    useUIStore.getState().requestLeaveEdit(() => useUIStore.getState().openPromptDetail('b'));
    await useUIStore.getState().resolvePendingLeave('discard');
    const state = useUIStore.getState();
    expect(state.selectedPromptId).toBe('b');
    expect(state.detailMode).toBe('view');
    expect(state.isEditorDirty).toBe(false);
  });

  it('save runs the action only when saving succeeds', async () => {
    const action = vi.fn();
    useUIStore.getState().startEditPrompt('a');
    useUIStore.getState().setEditorDirty(true);

    useUIStore.getState().setEditorSaveHandler(async () => false);
    useUIStore.getState().requestLeaveEdit(action);
    await useUIStore.getState().resolvePendingLeave('save');
    expect(action).not.toHaveBeenCalled();
    expect(useUIStore.getState().pendingLeaveAction).toBeNull();

    useUIStore.getState().setEditorSaveHandler(async () => true);
    useUIStore.getState().requestLeaveEdit(action);
    await useUIStore.getState().resolvePendingLeave('save');
    expect(action).toHaveBeenCalledTimes(1);
  });
});
