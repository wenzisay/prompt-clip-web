import { describe, expect, it, vi } from 'vitest';
import {
  PROMPT_DRAG_MIME_TYPE,
  attachPromptDragPreview,
  extractDraggedPromptIds,
  hasPromptDragPayload,
  mergeTagIntoPromptTags,
  normalizePromptTag,
  parseDraggedPromptIds,
  resolveDraggedPromptIds,
  serializeDraggedPromptIds,
} from './promptDrag';

describe('promptDrag helpers', () => {
  it('resolves dragged prompt ids for single and multi-selected items', () => {
    expect(resolveDraggedPromptIds('p1', [])).toEqual(['p1']);
    expect(resolveDraggedPromptIds('p1', ['p2', 'p3'])).toEqual(['p1']);
    expect(resolveDraggedPromptIds('p2', ['p2', 'p3', 'p2'])).toEqual(['p2', 'p3']);
  });

  it('serializes and parses dragged prompt ids safely', () => {
    const raw = serializeDraggedPromptIds(['p1', 'p2', 'p1']);
    expect(parseDraggedPromptIds(raw)).toEqual(['p1', 'p2']);
    expect(parseDraggedPromptIds('invalid-json')).toEqual([]);
    expect(parseDraggedPromptIds('')).toEqual([]);
  });

  it('detects and extracts prompt drag payloads with WKWebView fallback support', () => {
    expect(hasPromptDragPayload({ types: [PROMPT_DRAG_MIME_TYPE] } as unknown as DataTransfer, [])).toBe(true);
    expect(hasPromptDragPayload({ types: ['text/plain'] } as unknown as DataTransfer, ['p1'])).toBe(true);
    expect(hasPromptDragPayload({ types: ['text/plain'] } as unknown as DataTransfer, [])).toBe(false);

    const fromTransfer = extractDraggedPromptIds(
      { getData: (type: string) => (type === PROMPT_DRAG_MIME_TYPE ? '["p1","p2"]' : '') },
      ['fallback']
    );
    expect(fromTransfer).toEqual(['p1', 'p2']);

    const fromFallback = extractDraggedPromptIds({ getData: () => '' }, ['p3', 'p4']);
    expect(fromFallback).toEqual(['p3', 'p4']);
  });

  it('normalizes and merges tags without duplicates', () => {
    expect(normalizePromptTag(' #设计/UI/ ')).toBe('设计/UI');

    expect(mergeTagIntoPromptTags(['写作'], '设计')).toEqual({
      nextTags: ['写作', '设计'],
      added: true,
      normalizedTag: '设计',
    });

    expect(mergeTagIntoPromptTags(['#设计', '写作'], '设计')).toEqual({
      nextTags: ['#设计', '写作'],
      added: false,
      normalizedTag: '设计',
    });
  });

  it('attaches a compact drag preview pill and cleans up the temporary DOM node', () => {
    vi.useFakeTimers();
    const setDragImage = vi.fn();
    const initialChildCount = document.body.children.length;

    attachPromptDragPreview({ setDragImage }, '超长标题的测试笔记', 3);

    expect(setDragImage).toHaveBeenCalledOnce();
    const [ghostEl, offsetX, offsetY] = setDragImage.mock.calls[0] as [HTMLElement, number, number];
    expect(offsetX).toBe(0);
    expect(offsetY).toBe(0);
    expect(ghostEl.textContent).toContain('超长标题的测试笔记');
    expect(ghostEl.textContent).toContain('3');

    vi.runAllTimers();
    expect(document.body.children.length).toBe(initialChildCount);
    vi.useRealTimers();
  });
});
