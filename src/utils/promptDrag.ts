/**
 * Prompt 拖拽打标签辅助纯函数
 */

export const PROMPT_DRAG_MIME_TYPE = 'application/x-promptclip-prompt-ids';

export function normalizePromptTag(value: string): string {
  return value.trim().replace(/^#/, '').replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
}

/**
 * 解析本次拖拽实际涵盖的 Prompt IDs：
 * - 若拖拽项位于当前批量选中集合内，则携带全部已选中的条目（批量打标）
 * - 否则仅携带当前拖动的单条
 */
export function resolveDraggedPromptIds(
  draggedId: string,
  selectedIds: readonly string[]
): string[] {
  if (selectedIds.includes(draggedId)) {
    return Array.from(new Set(selectedIds));
  }
  return [draggedId];
}

export function serializeDraggedPromptIds(promptIds: readonly string[]): string {
  return JSON.stringify(Array.from(new Set(promptIds.filter(Boolean))));
}

export function parseDraggedPromptIds(raw: string): string[] {
  if (!raw.trim()) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      )
    );
  } catch {
    return [];
  }
}

/**
 * 判断当前拖放事件是否携带 Prompt 数据。
 * 兼容 WKWebView / Safari 在 dragover 阶段无法读取 getData() 的限制。
 */
export function hasPromptDragPayload(
  dataTransfer: Pick<DataTransfer, 'types'> | null | undefined,
  fallbackIds: readonly string[]
): boolean {
  if (fallbackIds.length > 0) return true;
  if (!dataTransfer?.types) return false;
  return Array.from(dataTransfer.types).includes(PROMPT_DRAG_MIME_TYPE);
}

/**
 * 提取拖放事件中的 Prompt IDs：优先读取 DataTransfer，缺省回退至内存中的 draggingPromptIds。
 */
export function extractDraggedPromptIds(
  dataTransfer: Pick<DataTransfer, 'getData'> | null | undefined,
  fallbackIds: readonly string[]
): string[] {
  const fromTransfer = dataTransfer ? parseDraggedPromptIds(dataTransfer.getData(PROMPT_DRAG_MIME_TYPE)) : [];
  if (fromTransfer.length > 0) {
    return fromTransfer;
  }
  return Array.from(new Set(fallbackIds.filter(Boolean)));
}

/**
 * 将新标签合并到已有标签列表（自动规范化并按忽略前导 # 去重）。
 */
export function mergeTagIntoPromptTags(
  existingTags: readonly string[],
  tagToAdd: string
): { nextTags: string[]; added: boolean; normalizedTag: string } {
  const normalizedTag = normalizePromptTag(tagToAdd);
  if (!normalizedTag) {
    return { nextTags: [...existingTags], added: false, normalizedTag: '' };
  }

  const alreadyExists = existingTags.some((tag) => normalizePromptTag(tag) === normalizedTag);
  if (alreadyExists) {
    return { nextTags: [...existingTags], added: false, normalizedTag };
  }

  return {
    nextTags: [...existingTags, normalizedTag],
    added: true,
    normalizedTag,
  };
}

/**
 * 为笔记拖拽生成紧凑小胶囊预览，并错开鼠标光标右下方，避免大卡片遮挡左侧标签树视线。
 * 通过透明外层容器 + (0, 0) 锚点实现跨 Chrome / macOS WKWebView 一致的右下方偏移。
 */
export function attachPromptDragPreview(
  dataTransfer: Pick<DataTransfer, 'setDragImage'> | null | undefined,
  title: string,
  count: number
): void {
  if (!dataTransfer || typeof dataTransfer.setDragImage !== 'function') return;
  if (typeof document === 'undefined' || !document.body) return;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.top = '-9999px';
  wrapper.style.left = '-9999px';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.padding = '12px 0 0 16px';
  wrapper.style.zIndex = '9999';

  const pill = document.createElement('div');
  pill.style.display = 'inline-flex';
  pill.style.alignItems = 'center';
  pill.style.gap = '6px';
  pill.style.maxWidth = '190px';
  pill.style.height = '30px';
  pill.style.padding = '0 10px';
  pill.style.borderRadius = '8px';
  pill.style.border = '1px solid rgba(37, 99, 235, 0.35)';
  pill.style.background = 'rgba(255, 255, 255, 0.96)';
  pill.style.color = '#111827';
  pill.style.fontSize = '12px';
  pill.style.fontWeight = '500';
  pill.style.lineHeight = '1';
  pill.style.boxShadow = '0 6px 16px rgba(15, 23, 42, 0.14)';
  pill.style.whiteSpace = 'nowrap';

  const dot = document.createElement('span');
  dot.style.width = '6px';
  dot.style.height = '6px';
  dot.style.borderRadius = '9999px';
  dot.style.background = '#2563eb';
  dot.style.flexShrink = '0';
  pill.appendChild(dot);

  const label = document.createElement('span');
  label.textContent = title.trim() || 'Prompt';
  label.style.overflow = 'hidden';
  label.style.textOverflow = 'ellipsis';
  label.style.whiteSpace = 'nowrap';
  pill.appendChild(label);

  if (count > 1) {
    const badge = document.createElement('span');
    badge.textContent = `${count}`;
    badge.style.display = 'inline-flex';
    badge.style.alignItems = 'center';
    badge.style.justifyContent = 'center';
    badge.style.minWidth = '18px';
    badge.style.height = '18px';
    badge.style.padding = '0 5px';
    badge.style.borderRadius = '9999px';
    badge.style.background = '#2563eb';
    badge.style.color = '#ffffff';
    badge.style.fontSize = '11px';
    badge.style.fontWeight = '600';
    badge.style.flexShrink = '0';
    pill.appendChild(badge);
  }

  wrapper.appendChild(pill);
  document.body.appendChild(wrapper);
  dataTransfer.setDragImage(wrapper, 0, 0);

  const cleanup = () => {
    wrapper.remove();
  };
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(cleanup);
  } else {
    setTimeout(cleanup, 0);
  }
}
