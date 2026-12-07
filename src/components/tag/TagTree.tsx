/**
 * 标签树组件
 */

import { useTagStore } from '@/stores/tagStore';
import { useTranslation } from '@/i18n';
import { usePromptStore } from '@/stores/promptStore';
import { useUIStore } from '@/stores/uiStore';
import { useFileStore } from '@/stores/fileStore';
import { PromptService } from '@/services/promptService';
import { fileRepository } from '@/services/fileRepository';
import { TagService } from '@/services/tagService';
import { extractDraggedPromptIds, hasPromptDragPayload } from '@/utils/promptDrag';
import type { TagTreeNode } from '@/types/tag';
import { useEffect, useRef, useState } from 'react';

const DRAG_AUTO_EXPAND_DELAY_MS = 450;

interface TreeNodeProps {
  node: TagTreeNode;
  level: number;
  scope: TagTreeNodeScope;
  showFullName?: boolean;
  expandedNames: Set<string>;
  activeScope: TagTreeNodeScope | null;
  onSetActiveScope: (scope: TagTreeNodeScope) => void;
  onToggleExpand: (tagName: string) => void;
  onEnsureExpanded: (tagName: string) => void;
}

function TreeNode({
  node,
  level,
  scope,
  showFullName = false,
  expandedNames,
  activeScope,
  onSetActiveScope,
  onToggleExpand,
  onEnsureExpanded,
}: TreeNodeProps) {
  const { t } = useTranslation();
  const {
    pinnedTags,
    togglePin,
    getTagColor,
    renamePinnedTag,
    removePinnedTag,
  } = useTagStore();
  const { prompts, filter, setFilter, updatePrompt } = usePromptStore();
  const { workspace } = useFileStore();
  const { clearSelection, draggingPromptIds, clearDraggingPromptIds, addToast } = useUIStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const dragDepthRef = useRef(0);
  const expandTimerRef = useRef<number | null>(null);

  const hasChildren = node.children.length > 0;
  const isActive = isTagTreeNodeActive(filter.tag, activeScope, node.name, scope);
  const color = getTagColor(node.name);
  const isPinned = pinnedTags.includes(node.name);
  const isExpanded = expandedNames.has(node.name);

  // 切换展开
  const handleToggleExpand = () => {
    if (hasChildren) {
      onToggleExpand(node.name);
    }
  };

  // 点击筛选
  const handleClick = () => {
    clearSelection();
    onSetActiveScope(scope);
    setFilter({ tag: node.name });
  };

  const handleTogglePin = (event: React.MouseEvent) => {
    event.stopPropagation();
    void togglePin(node.name, workspace);
    setIsMenuOpen(false);
  };

  const handleRename = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!workspace || isBusy) return;

    const input = window.prompt(t.app.renameTagPrompt, `#${node.name}`);
    const nextTag = TagService.normalizeTagPath(input || '');
    if (!nextTag || nextTag === node.name) {
      setIsMenuOpen(false);
      return;
    }

    setIsBusy(true);
    try {
      const affectedPrompts = prompts.filter((prompt) =>
        prompt.tags.some((tag) => TagService.isTagMatch(tag, node.name))
      );

      for (const prompt of affectedPrompts) {
        const updated = await PromptService.updatePrompt(
          fileRepository,
          workspace,
          prompt,
          {
            id: prompt.id,
            tags: TagService.renameTagsInList(prompt.tags, node.name, nextTag),
          }
        );
        updatePrompt(updated);
      }

      await renamePinnedTag(node.name, nextTag, workspace);
      if (filter.tag && TagService.isTagMatch(filter.tag, node.name)) {
        setFilter({ tag: `${nextTag}${filter.tag.slice(node.name.length)}` });
      }
    } finally {
      setIsBusy(false);
      setIsMenuOpen(false);
    }
  };

  const handleRemove = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!workspace || isBusy) return;

    const confirmed = window.confirm(t.app.removeTagConfirm(node.name));
    if (!confirmed) {
      setIsMenuOpen(false);
      return;
    }

    setIsBusy(true);
    try {
      const affectedPrompts = prompts.filter((prompt) =>
        prompt.tags.some((tag) => TagService.isTagMatch(tag, node.name))
      );

      for (const prompt of affectedPrompts) {
        const updated = await PromptService.updatePrompt(
          fileRepository,
          workspace,
          prompt,
          {
            id: prompt.id,
            tags: TagService.removeTagFromList(prompt.tags, node.name),
          }
        );
        updatePrompt(updated);
      }

      await removePinnedTag(node.name, workspace);
      if (filter.tag && TagService.isTagMatch(filter.tag, node.name)) {
        setFilter({ tag: undefined });
      }
    } finally {
      setIsBusy(false);
      setIsMenuOpen(false);
    }
  };

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  useEffect(() => {
    return () => {
      if (expandTimerRef.current !== null) {
        window.clearTimeout(expandTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (draggingPromptIds.length === 0) {
      dragDepthRef.current = 0;
      setIsDragOver(false);
      if (expandTimerRef.current !== null) {
        window.clearTimeout(expandTimerRef.current);
        expandTimerRef.current = null;
      }
    }
  }, [draggingPromptIds.length]);

  const clearAutoExpandTimer = () => {
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (!workspace || !hasPromptDragPayload(event.dataTransfer, draggingPromptIds)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragOver(true);

    if (hasChildren && !isExpanded && expandTimerRef.current === null) {
      expandTimerRef.current = window.setTimeout(() => {
        expandTimerRef.current = null;
        onEnsureExpanded(node.name);
      }, DRAG_AUTO_EXPAND_DELAY_MS);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!workspace || !hasPromptDragPayload(event.dataTransfer, draggingPromptIds)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!isDragOver && dragDepthRef.current === 0) {
      return;
    }
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
      clearAutoExpandTimer();
    }
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    clearAutoExpandTimer();

    if (!workspace || isBusy) {
      clearDraggingPromptIds();
      return;
    }

    const promptIds = extractDraggedPromptIds(event.dataTransfer, draggingPromptIds);
    clearDraggingPromptIds();
    if (promptIds.length === 0) return;

    const promptMap = new Map(usePromptStore.getState().prompts.map((item) => [item.id, item]));
    const targetPrompts = promptIds
      .map((id) => promptMap.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (targetPrompts.length === 0) return;

    setIsBusy(true);
    try {
      const result = await PromptService.addTagToPrompts(
        fileRepository,
        workspace,
        targetPrompts,
        node.name
      );

      for (const updated of result.updatedPrompts) {
        updatePrompt(updated);
      }

      if (result.updatedPrompts.length > 0) {
        addToast({
          type: 'success',
          message: t.app.dragTagAdded(result.normalizedTag, result.updatedPrompts.length),
          duration: 2200,
        });
      } else if (result.failedCount > 0) {
        addToast({
          type: 'error',
          message: t.app.dragTagFailed,
          duration: 3000,
        });
      } else {
        addToast({
          type: 'info',
          message: t.app.dragTagAlreadyExists(result.normalizedTag, targetPrompts.length),
          duration: 2000,
        });
      }
    } catch (error) {
      console.error('Failed to tag dropped prompts:', error);
      addToast({
        type: 'error',
        message: t.app.dragTagFailed,
        duration: 3000,
      });
    } finally {
      setIsBusy(false);
    }
  };

  // 计算缩进
  const indent = level * 16;

  return (
    <div>
      {/* 节点 */}
      <div
        onClick={handleClick}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={(event) => void handleDrop(event)}
        data-testid={`tag-tree-node-${scope}-${node.name}`}
        data-drag-over={isDragOver ? 'true' : undefined}
        className={`
          flex items-center gap-1 py-1.5 px-2 rounded-lg cursor-pointer
          transition-colors group
          ${
            isDragOver
              ? 'bg-accent-soft text-accent ring-2 ring-accent/60'
              : isActive
                ? 'bg-accent-soft text-accent'
                : 'hover:bg-surface-dim'
          }
        `}
        style={{ paddingLeft: `${indent + 8}px` }}
      >
        {/* 展开/折叠按钮 */}
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleToggleExpand();
            }}
            className="p-0.5 rounded hover:bg-surface-high"
          >
            <span
              className={`material-symbols-outlined text-lg text-muted transition-transform ${
                isExpanded ? 'rotate-90' : ''
              }`}
            >
              chevron_right
            </span>
          </button>
        ) : (
          <span className="w-6" />
        )}

        {/* 标签颜色指示器 */}
        <span
          className={`w-2 h-2 rounded-full ${
            color === 'blue'
              ? 'bg-blue-500'
              : color === 'purple'
              ? 'bg-purple-500'
              : color === 'violet'
              ? 'bg-violet-500'
              : 'bg-gray-400'
          }`}
        />

        {/* 标签名称 */}
        <span className="flex-1 text-xs truncate">
          {showFullName ? node.name : node.displayName}
        </span>

        {isPinned && (
          <span className="material-symbols-outlined text-sm text-muted">
            push_pin
          </span>
        )}

        {/* 计数或拖拽放入提示 */}
        {isDragOver ? (
          <span
            data-testid="tag-drop-badge"
            className="inline-flex items-center gap-0.5 rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-medium leading-none text-white"
          >
            <span className="material-symbols-outlined text-[13px] leading-none">add</span>
            {draggingPromptIds.length > 1 && <span>{draggingPromptIds.length}</span>}
          </span>
        ) : (
          <span
            className={`text-xs ${
              isActive ? 'text-accent' : 'text-muted'
            }`}
          >
            {node.count}
          </span>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setIsMenuOpen((value) => !value);
            }}
            disabled={isBusy}
            className="w-6 h-6 inline-flex items-center justify-center rounded-md text-muted opacity-0 group-hover:opacity-100 hover:bg-surface-high transition disabled:opacity-40"
            aria-label={t.app.tagActions}
            title={t.app.tagActions}
          >
            <span className="material-symbols-outlined text-base">
              more_horiz
            </span>
          </button>

          {isMenuOpen && (
            <div
              className="absolute right-0 top-full mt-1 w-36 bg-surface border border-border rounded-lg shadow-card py-1 z-20"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={handleTogglePin}
                className="w-full px-3 py-2 text-left text-sm text-fg hover:bg-surface-dim transition-colors flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-lg">
                  {isPinned ? 'keep_off' : 'push_pin'}
                </span>
                {isPinned ? t.app.unpin : t.app.pin}
              </button>
              <button
                type="button"
                onClick={handleRename}
                disabled={!workspace || isBusy}
                className="w-full px-3 py-2 text-left text-sm text-fg hover:bg-surface-dim transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-lg">edit</span>
                {t.app.rename}
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={!workspace || isBusy}
                className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-lg">delete</span>
                {t.app.deleteTag}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 子节点 */}
      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.name}
              node={child}
              level={level + 1}
              scope={scope}
              showFullName={showFullName}
              expandedNames={expandedNames}
              activeScope={activeScope}
              onSetActiveScope={onSetActiveScope}
              onToggleExpand={onToggleExpand}
              onEnsureExpanded={onEnsureExpanded}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function TagTree() {
  const { t } = useTranslation();
  const { tagTree, pinnedTags } = useTagStore();
  const { filter } = usePromptStore();
  const [pinnedExpandedNames, setPinnedExpandedNames] = useState<Set<string>>(new Set());
  const [allExpandedNames, setAllExpandedNames] = useState<Set<string>>(new Set());
  const [activeScope, setActiveScope] = useState<TagTreeNodeScope | null>(null);

  useEffect(() => {
    if (!filter.tag) {
      setActiveScope(null);
    }
  }, [filter.tag]);

  const togglePinnedExpand = (tagName: string) => {
    setPinnedExpandedNames((current) => toggleExpandedName(current, tagName));
  };

  const ensurePinnedExpanded = (tagName: string) => {
    setPinnedExpandedNames((current) => ensureExpandedName(current, tagName));
  };

  const toggleAllExpand = (tagName: string) => {
    setAllExpandedNames((current) => toggleExpandedName(current, tagName));
  };

  const ensureAllExpanded = (tagName: string) => {
    setAllExpandedNames((current) => ensureExpandedName(current, tagName));
  };

  // 置顶标签
  const pinnedNodes = flattenNodes(tagTree)
    .filter((node) => pinnedTags.includes(node.name))
    .sort((a, b) => {
      const aIndex = pinnedTags.indexOf(a.name);
      const bIndex = pinnedTags.indexOf(b.name);
      return aIndex - bIndex;
    });

  return (
    <div className="space-y-1">
      {/* 置顶标签 */}
      {pinnedNodes.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1 px-2 py-1">
            <span className="material-symbols-outlined text-lg text-muted">
              push_pin
            </span>
            <span className="text-xs font-semibold text-muted uppercase">
              {t.app.pinnedTags}
            </span>
          </div>
          {pinnedNodes.map((node) => (
            <TreeNode
              key={node.name}
              node={node}
              level={0}
              scope="pinned"
              showFullName
              expandedNames={pinnedExpandedNames}
              activeScope={activeScope}
              onSetActiveScope={setActiveScope}
              onToggleExpand={togglePinnedExpand}
              onEnsureExpanded={ensurePinnedExpanded}
            />
          ))}
        </div>
      )}

      {/* 所有标签 */}
      {tagTree.length > 0 && (
        <div className="space-y-1">
          {pinnedNodes.length > 0 && (
            <div className="flex items-center gap-1 px-2 py-1 mt-2">
              <span className="material-symbols-outlined text-lg text-muted">
                folder
              </span>
              <span className="text-xs font-semibold text-muted uppercase">
                {t.app.allTags}
              </span>
            </div>
          )}
          {tagTree.map((node) => (
            <TreeNode
              key={node.name}
              node={node}
              level={0}
              scope="all"
              expandedNames={allExpandedNames}
              activeScope={activeScope}
              onSetActiveScope={setActiveScope}
              onToggleExpand={toggleAllExpand}
              onEnsureExpanded={ensureAllExpanded}
            />
          ))}
        </div>
      )}

      {/* 空状态 */}
      {tagTree.length === 0 && (
        <div className="py-4 text-center text-muted text-sm">
          {t.app.noTags}
        </div>
      )}
    </div>
  );
}

function flattenNodes(nodes: TagTreeNode[]): TagTreeNode[] {
  return nodes.flatMap((node) => [node, ...flattenNodes(node.children)]);
}

function toggleExpandedName(current: Set<string>, tagName: string): Set<string> {
  const next = new Set(current);
  if (next.has(tagName)) {
    next.delete(tagName);
  } else {
    next.add(tagName);
  }
  return next;
}

function ensureExpandedName(current: Set<string>, tagName: string): Set<string> {
  if (current.has(tagName)) return current;
  const next = new Set(current);
  next.add(tagName);
  return next;
}

export type TagTreeNodeScope = 'pinned' | 'all';

export function isTagTreeNodeActive(
  filterTag: string | undefined,
  activeScope: TagTreeNodeScope | null,
  nodeName: string,
  scope: TagTreeNodeScope
): boolean {
  if (filterTag !== nodeName) {
    return false;
  }

  if (activeScope) {
    return activeScope === scope;
  }

  return scope === 'all';
}
