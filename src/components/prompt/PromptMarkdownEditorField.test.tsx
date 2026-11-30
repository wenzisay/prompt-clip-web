import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PromptMarkdownEditorField } from './PromptMarkdownEditorField';

vi.mock('@/components/markdown/MarkdownLiveEditor', () => ({
  MarkdownLiveEditor: ({
    ariaLabel,
    className,
    toolbarEnd,
  }: {
    ariaLabel: string;
    className?: string;
    toolbarEnd?: ReactNode;
  }) => (
    <div data-testid="markdown-live-editor" aria-label={ariaLabel} className={className}>
      {toolbarEnd}
    </div>
  ),
}));

afterEach(cleanup);

describe('PromptMarkdownEditorField', () => {
  it('places the mode toggle and fullscreen action in the editor toolbar end slot', async () => {
    render(
      <PromptMarkdownEditorField
        value="# 标题"
        onChange={vi.fn()}
        mode="live"
        onModeChange={vi.fn()}
      />
    );

    const editor = await screen.findByTestId('markdown-live-editor');
    expect(editor.querySelector('[aria-label="全屏编辑"]')).not.toBeNull();
    expect(editor.innerHTML).toContain('open_in_full');
    expect(editor.querySelector('[aria-label="切换 Markdown 显示模式"]')).not.toBeNull();
  });

  it('can render in fullscreen layout', async () => {
    const { container } = render(
      <PromptMarkdownEditorField
        value="# 标题"
        onChange={vi.fn()}
        mode="source"
        onModeChange={vi.fn()}
        initialIsFullscreen
      />
    );

    const editor = await screen.findByTestId('markdown-live-editor');
    expect(container.innerHTML).toContain('fixed inset-0');
    expect(container.innerHTML).toContain('prompt-markdown-editor-field--fullscreen');
    expect(editor.className).toContain('h-full min-h-0 flex-1');
    expect(editor.querySelector('[aria-label="退出全屏"]')).not.toBeNull();
    expect(editor.innerHTML).toContain('close_fullscreen');
  });

  it('renders the live markdown editor region with prompt content label', async () => {
    render(
      <PromptMarkdownEditorField
        value="# 标题"
        onChange={vi.fn()}
        mode="live"
        onModeChange={vi.fn()}
      />
    );

    const editor = await screen.findByTestId('markdown-live-editor');
    expect(editor.getAttribute('aria-label')).toBe('Prompt 内容');
  });
});
