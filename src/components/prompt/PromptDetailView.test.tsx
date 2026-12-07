import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PromptService } from '@/services/promptService';
import { useFileStore } from '@/stores/fileStore';
import { usePromptStore } from '@/stores/promptStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useTagStore } from '@/stores/tagStore';
import type { Prompt } from '@/types/prompt';
import {
  AnnotationSummaryIndicator,
  HistoryAction,
  PromptContentView,
  PromptDetailView,
} from './PromptDetailView';

afterEach(() => {
  cleanup();
});

describe('DetailPanel history action', () => {
  it('hides the history button when history versions are disabled', () => {
    const markup = renderToStaticMarkup(
      <HistoryAction isHistoryEnabled={false} onOpen={vi.fn()} />
    );

    expect(markup).not.toContain('aria-label="查看历史版本"');
  });

  it('shows the history button when history versions are enabled', () => {
    const markup = renderToStaticMarkup(
      <HistoryAction isHistoryEnabled onOpen={vi.fn()} />
    );

    expect(markup).toContain('aria-label="查看历史版本"');
  });
});

describe('AnnotationSummaryIndicator', () => {
  it('shows no annotations when count is zero', () => {
    const markup = renderToStaticMarkup(
      <AnnotationSummaryIndicator count={0} onClick={vi.fn()} />
    );

    expect(markup).toContain('<button');
    expect(markup).toContain('无批注');
  });

  it('shows the annotation count', () => {
    const markup = renderToStaticMarkup(
      <AnnotationSummaryIndicator count={3} onClick={vi.fn()} />
    );

    expect(markup).toContain('aria-label="3 条批注"');
    expect(markup).toContain('3 条批注');
  });
});

describe('PromptContentView', () => {
  it('renders a mode toggle above prompt content', () => {
    const markup = renderToStaticMarkup(
      <PromptContentView
        content="# 标题"
        mode="preview"
        onModeChange={vi.fn()}
      />
    );

    expect(markup).toContain('aria-label="切换 Markdown 显示模式"');
    expect(markup).toContain('aria-label="源码模式"');
    expect(markup).toContain('aria-label="渲染模式"');
    expect(markup).not.toContain('>文本<');
    expect(markup).not.toContain('>预览<');
  });

  it('renders raw markdown in text mode', () => {
    const markup = renderToStaticMarkup(
      <PromptContentView
        content="# 标题\n\n正文"
        mode="text"
        onModeChange={vi.fn()}
      />
    );

    expect(markup).toContain('# 标题');
    expect(markup).toContain('正文');
  });

  it('shows a double-click-to-edit hint only when the callback is provided', () => {
    const withHint = renderToStaticMarkup(
      <PromptContentView
        content="# 标题"
        mode="preview"
        onModeChange={vi.fn()}
        onContentDoubleClick={vi.fn()}
      />
    );
    const withoutHint = renderToStaticMarkup(
      <PromptContentView content="# 标题" mode="preview" onModeChange={vi.fn()} />
    );

    expect(withHint).toContain('title="双击进入编辑"');
    expect(withoutHint).not.toContain('双击进入编辑');
  });

  it('triggers the edit callback when double-clicking the content body', () => {
    const onContentDoubleClick = vi.fn();
    const { getByTestId } = render(
      <PromptContentView
        content="# 标题"
        mode="preview"
        onModeChange={vi.fn()}
        onContentDoubleClick={onContentDoubleClick}
      />
    );

    fireEvent.dblClick(getByTestId('prompt-content-view-body'));

    expect(onContentDoubleClick).toHaveBeenCalledTimes(1);
  });

  it('triggers the edit callback in text mode as well', () => {
    const onContentDoubleClick = vi.fn();
    const { getByTestId } = render(
      <PromptContentView
        content="# 标题"
        mode="text"
        onModeChange={vi.fn()}
        onContentDoubleClick={onContentDoubleClick}
      />
    );

    fireEvent.dblClick(getByTestId('prompt-content-view-body'));

    expect(onContentDoubleClick).toHaveBeenCalledTimes(1);
  });
});

describe('PromptDetailView inline tagging', () => {
  const createPrompt = (tags: string[] = ['写作']): Prompt => {
    const now = new Date('2026-12-01T10:00:00Z');
    return {
      id: 'p1',
      title: '测试笔记',
      content: '正文内容',
      preview: '正文内容',
      isContentLoaded: true,
      tags,
      createdAt: now,
      updatedAt: now,
      copyCount: 0,
      pinned: false,
      filePath: 'p1.md',
    };
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds and removes tags directly in view mode', async () => {
    useSettingsStore.setState({ locale: 'zh-CN' });
    useFileStore.setState({
      workspace: { id: 'ws-1', name: 'prompts', platform: 'desktop', path: '/workspace' },
    });
    const prompt = createPrompt(['写作']);
    usePromptStore.setState({ prompts: [prompt], filteredPrompts: [prompt] });
    useTagStore.getState().setTags(['写作', '设计']);

    const updateTagsSpy = vi
      .spyOn(PromptService, 'updatePromptTags')
      .mockImplementation(async (_repo, _ws, target, nextTags) => ({
        ...target,
        tags: [...nextTags],
      }));

    render(<PromptDetailView prompt={prompt} />);

    fireEvent.click(screen.getByRole('button', { name: /添加标签/ }));
    const input = screen.getByPlaceholderText('标签名称');
    fireEvent.change(input, { target: { value: '设计' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(updateTagsSpy).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        prompt,
        ['写作', '设计']
      );
    });
    expect(usePromptStore.getState().prompts[0].tags).toEqual(['写作', '设计']);

    fireEvent.click(screen.getByRole('button', { name: '移除标签 写作' }));

    await waitFor(() => {
      expect(updateTagsSpy).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        prompt,
        []
      );
    });
  });
});
