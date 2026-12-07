/**
 * 两栏布局左侧：筛选按钮 + 单列虚拟列表
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from '@/i18n';
import { usePromptStore } from '@/stores/promptStore';
import { useUIStore } from '@/stores/uiStore';
import { FilterTabs } from '@/components/layout/FilterTabs';
import { PromptListItem } from './PromptListItem';

const ESTIMATED_ITEM_HEIGHT = 92;
const ITEM_OVERSCAN = 6;

export function PromptList() {
  const { t } = useTranslation();
  const filteredPrompts = usePromptStore((state) => state.filteredPrompts);
  // 新建时左栏不高亮任何条目
  const selectedPromptId = useUIStore((state) =>
    state.detailMode === 'create' ? null : state.selectedPromptId
  );
  const [openMenuPromptId, setOpenMenuPromptId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const handleSelect = useCallback((promptId: string) => {
    const ui = useUIStore.getState();
    ui.requestLeaveEdit(() => ui.openPromptDetail(promptId));
  }, []);

  const virtualizer = useVirtualizer({
    count: filteredPrompts.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_ITEM_HEIGHT,
    overscan: ITEM_OVERSCAN,
  });

  // 选中项变化时滚到可见（进入两栏、↑/↓ 切换）
  const selectedIndex = filteredPrompts.findIndex((prompt) => prompt.id === selectedPromptId);
  useEffect(() => {
    if (selectedIndex < 0) return;
    virtualizer.scrollToIndex(selectedIndex, { align: 'auto' });
  }, [selectedIndex, virtualizer]);

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label={t.app.promptList}>
      <div className="shrink-0 overflow-x-auto px-3 pb-2 pt-3">
        <FilterTabs />
      </div>

      {filteredPrompts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <span className="material-symbols-outlined mb-2 text-4xl text-muted-light">
            search_off
          </span>
          <p className="text-sm text-muted">{t.app.noPromptsFound}</p>
        </div>
      ) : (
        <div ref={scrollRef} className="prompt-list-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((item) => {
              const prompt = filteredPrompts[item.index];
              if (!prompt) return null;
              return (
                <div
                  key={prompt.id}
                  data-index={item.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    zIndex: openMenuPromptId === prompt.id ? 20 : 0,
                    transform: `translateY(${item.start}px)`,
                  }}
                  className="pb-1"
                >
                  <PromptListItem
                    prompt={prompt}
                    isActive={prompt.id === selectedPromptId}
                    onSelect={handleSelect}
                    onMenuOpenChange={setOpenMenuPromptId}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
