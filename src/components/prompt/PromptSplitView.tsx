/**
 * 两栏布局容器：左侧单列列表 + 可拖动分隔条 + 右侧详情
 *
 * 主区域宽度不足时只显示详情（列表栏隐藏），变宽后自动恢复两栏。
 */

import { useEffect, useState } from 'react';
import { useTranslation } from '@/i18n';
import { useElementWidth } from '@/hooks/useElementWidth';
import { PromptList } from './PromptList';
import { PromptDetailPane } from './PromptDetailPane';

export const LIST_WIDTH_DEFAULT = 340;
export const LIST_WIDTH_MIN = 280;
export const LIST_WIDTH_MAX = 480;
export const NARROW_BREAKPOINT = 820;
export const LIST_WIDTH_STORAGE_KEY = 'promptclip:split-list-width';

export function clampListWidth(width: number): number {
  return Math.min(Math.max(width, LIST_WIDTH_MIN), LIST_WIDTH_MAX);
}

function getInitialListWidth(): number {
  if (typeof window === 'undefined') return LIST_WIDTH_DEFAULT;
  const stored = window.localStorage.getItem(LIST_WIDTH_STORAGE_KEY);
  const parsed = stored === null ? NaN : Number(stored);
  return Number.isFinite(parsed) ? clampListWidth(parsed) : LIST_WIDTH_DEFAULT;
}

export function PromptSplitView() {
  const { t } = useTranslation();
  const { ref, width: containerWidth } = useElementWidth<HTMLDivElement>();
  const [listWidth, setListWidth] = useState(getInitialListWidth);
  const [isResizing, setIsResizing] = useState(false);
  // 宽度尚未测出（0）时按宽屏处理，避免首帧闪一下
  const isNarrow = containerWidth > 0 && containerWidth < NARROW_BREAKPOINT;

  useEffect(() => {
    if (!isResizing) return;
    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  const handleResizeStart = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsResizing(true);
    const startX = event.clientX;
    const startWidth = listWidth;
    let nextWidth = startWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      nextWidth = clampListWidth(startWidth + moveEvent.clientX - startX);
      setListWidth(nextWidth);
    };

    const handlePointerUp = () => {
      setIsResizing(false);
      window.localStorage.setItem(LIST_WIDTH_STORAGE_KEY, String(nextWidth));
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  return (
    <div ref={ref} className="flex h-full min-h-0" data-testid="prompt-split-view">
      {!isNarrow && (
        <>
          <div
            className="shrink-0 bg-bg"
            style={{ width: listWidth }}
            data-testid="prompt-split-list"
          >
            <PromptList />
          </div>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t.app.resizeList}
            title={t.app.dragResize}
            onPointerDown={handleResizeStart}
            className={`
              relative w-px shrink-0 cursor-ew-resize bg-border
              after:absolute after:inset-y-0 after:-left-1 after:-right-1 after:content-['']
              hover:bg-accent ${isResizing ? 'bg-accent' : ''}
            `}
          />
        </>
      )}
      <div className="min-w-0 flex-1">
        <PromptDetailPane />
      </div>
    </div>
  );
}
