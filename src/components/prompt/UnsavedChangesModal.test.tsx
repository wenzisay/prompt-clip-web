import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UnsavedChangesModal } from './UnsavedChangesModal';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';

describe('UnsavedChangesModal', () => {
  beforeEach(() => {
    useSettingsStore.setState({ locale: 'zh-CN' });
    useUIStore.setState({
      isDetailOpen: true,
      selectedPromptId: 'a',
      detailMode: 'edit',
      isEditorDirty: true,
      editorSaveHandler: null,
      pendingLeaveAction: null,
    });
  });
  afterEach(() => {
    cleanup();
  });

  it('is hidden when nothing is pending', () => {
    render(<UnsavedChangesModal />);
    expect(screen.queryByText('有未保存的修改')).toBeNull();
  });

  it('cancel closes the dialog without running the action', () => {
    const action = vi.fn();
    useUIStore.setState({ pendingLeaveAction: action });
    render(<UnsavedChangesModal />);

    fireEvent.click(screen.getByRole('button', { name: '取消' }));

    expect(action).not.toHaveBeenCalled();
    expect(useUIStore.getState().pendingLeaveAction).toBeNull();
  });

  it('discard runs the action', () => {
    const action = vi.fn();
    useUIStore.setState({ pendingLeaveAction: action });
    render(<UnsavedChangesModal />);

    fireEvent.click(screen.getByRole('button', { name: '不保存' }));

    expect(action).toHaveBeenCalledTimes(1);
    expect(useUIStore.getState().detailMode).toBe('view');
  });

  it('save calls the registered handler and then runs the action', async () => {
    const action = vi.fn();
    const save = vi.fn().mockResolvedValue(true);
    useUIStore.setState({ pendingLeaveAction: action, editorSaveHandler: save });
    render(<UnsavedChangesModal />);

    fireEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledTimes(1);
  });
});
