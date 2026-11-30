import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  LIST_WIDTH_DEFAULT,
  LIST_WIDTH_STORAGE_KEY,
  PromptSplitView,
  clampListWidth,
} from './PromptSplitView';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useFileStore } from '@/stores/fileStore';
import { useUIStore } from '@/stores/uiStore';

vi.mock('./PromptList', () => ({ PromptList: () => <div>list</div> }));
vi.mock('./PromptDetailPane', () => ({ PromptDetailPane: () => <div>detail</div> }));

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.instances.push(this);
  }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  trigger(width: number) {
    this.callback(
      [{ contentRect: { width } } as unknown as ResizeObserverEntry],
      this as unknown as ResizeObserver
    );
  }
}

function triggerWidth(width: number) {
  act(() => {
    FakeResizeObserver.instances.forEach((observer) => observer.trigger(width));
  });
}

describe('clampListWidth', () => {
  it('keeps the width between 280 and 480', () => {
    expect(clampListWidth(100)).toBe(280);
    expect(clampListWidth(1000)).toBe(480);
    expect(clampListWidth(350)).toBe(350);
  });
});

describe('PromptSplitView', () => {
  beforeEach(() => {
    FakeResizeObserver.instances = [];
    (globalThis as { ResizeObserver: typeof ResizeObserver }).ResizeObserver =
      FakeResizeObserver as unknown as typeof ResizeObserver;
    window.localStorage.clear();
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({ workspace: null });
    usePromptStore.setState({ prompts: [], filteredPrompts: [] });
    useUIStore.setState({ isDetailOpen: true, selectedPromptId: null, detailMode: 'view' });
  });
  afterEach(() => {
    cleanup();
  });

  it('uses the default width when nothing is stored', () => {
    render(<PromptSplitView />);

    expect(screen.getByTestId('prompt-split-list').style.width).toBe(`${LIST_WIDTH_DEFAULT}px`);
  });

  it('restores a stored width and ignores invalid values', () => {
    window.localStorage.setItem(LIST_WIDTH_STORAGE_KEY, '400');
    const { unmount } = render(<PromptSplitView />);
    expect(screen.getByTestId('prompt-split-list').style.width).toBe('400px');
    unmount();

    window.localStorage.setItem(LIST_WIDTH_STORAGE_KEY, 'abc');
    render(<PromptSplitView />);
    expect(screen.getByTestId('prompt-split-list').style.width).toBe(`${LIST_WIDTH_DEFAULT}px`);
  });

  it('hides the list on narrow widths and restores it when wide again', () => {
    render(<PromptSplitView />);

    triggerWidth(800);
    expect(screen.queryByTestId('prompt-split-list')).toBeNull();
    expect(screen.getByText('detail')).toBeTruthy();

    triggerWidth(1200);
    expect(screen.getByTestId('prompt-split-list')).toBeTruthy();
  });

  it('resizes by dragging the separator and remembers the width', () => {
    render(<PromptSplitView />);
    const separator = screen.getByRole('separator', { name: '调整列表宽度' });

    fireEvent.pointerDown(separator, { clientX: 340 });
    act(() => {
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 400 }));
      window.dispatchEvent(new MouseEvent('pointerup'));
    });

    expect(screen.getByTestId('prompt-split-list').style.width).toBe('400px');
    expect(window.localStorage.getItem(LIST_WIDTH_STORAGE_KEY)).toBe('400');
  });
});
