/**
 * 两栏布局左侧的紧凑列表条目
 */

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { Prompt } from '@/types/prompt';
import { useTranslation } from '@/i18n';
import { useUIStore } from '@/stores/uiStore';
import { usePromptStore } from '@/stores/promptStore';
import { useFileStore } from '@/stores/fileStore';
import { IconButton } from '@/components/common';
import { formatDateTime } from '@/utils/date';
import {
  PROMPT_DRAG_MIME_TYPE,
  attachPromptDragPreview,
  serializeDraggedPromptIds,
} from '@/utils/promptDrag';
import { PromptService } from '@/services/promptService';
import { fileRepository } from '@/services/fileRepository';
import { copyPromptToClipboard, getPromptCardDate, PromptCardActionsMenu } from './PromptCard';

export interface PromptListItemProps {
  prompt: Prompt;
  isActive: boolean;
  onSelect: (promptId: string) => void;
  /** 菜单打开状态变化（虚拟列表用来抬高所在行的层级） */
  onMenuOpenChange?: (promptId: string | null) => void;
}

export const PromptListItem = memo(function PromptListItem({
  prompt,
  isActive,
  onSelect,
  onMenuOpenChange,
}: PromptListItemProps) {
  const { locale, t } = useTranslation();
  const workspace = useFileStore((state) => state.workspace);
  const updatePrompt = usePromptStore((state) => state.updatePrompt);
  const isDragging = useUIStore((state) => state.draggingPromptIds.includes(prompt.id));
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const setMenuOpen = useCallback(
    (open: boolean) => {
      setIsMenuOpen(open);
      onMenuOpenChange?.(open ? prompt.id : null);
    },
    [onMenuOpenChange, prompt.id]
  );

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen, setMenuOpen]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await copyPromptToClipboard({
        prompt,
        workspace,
        onCopied: () => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        },
      });
    } catch (error) {
      console.error('复制失败:', error);
    }
  };

  const handleTogglePin = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!workspace) return;
    const updated = await PromptService.togglePinned(fileRepository, workspace, prompt);
    updatePrompt(updated);
  };

  const handleMenuTogglePin = async (e: React.MouseEvent) => {
    await handleTogglePin(e);
    setMenuOpen(false);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    useUIStore.getState().openShareModal(prompt.id);
    setMenuOpen(false);
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    const ui = useUIStore.getState();
    ui.requestLeaveEdit(() => ui.startEditPrompt(prompt.id));
    setMenuOpen(false);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    const ui = useUIStore.getState();
    ui.requestLeaveEdit(() => ui.openModal('delete', prompt.id));
    setMenuOpen(false);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (!workspace) {
      e.preventDefault();
      return;
    }
    const ids = [prompt.id];
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData(PROMPT_DRAG_MIME_TYPE, serializeDraggedPromptIds(ids));
    e.dataTransfer.setData('text/plain', prompt.title);
    attachPromptDragPreview(e.dataTransfer, prompt.title, ids.length);
    useUIStore.getState().setDraggingPromptIds(ids);
    if (isMenuOpen) {
      setMenuOpen(false);
    }
  };

  const handleDragEnd = () => {
    useUIStore.getState().clearDraggingPromptIds();
  };

  return (
    <div
      draggable={Boolean(workspace)}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onClick={() => onSelect(prompt.id)}
      aria-current={isActive ? 'true' : undefined}
      data-testid="prompt-list-item"
      className={`
        prompt-list-item group relative cursor-pointer rounded-lg border-l-[3px] px-3 py-2.5 transition-colors
        ${isActive ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-surface-dim'}
        ${isDragging ? 'opacity-60' : ''}
        ${isMenuOpen ? 'z-30' : ''}
      `}
    >
      <div className="flex items-center gap-2">
        <h3 className="flex-1 truncate text-sm font-medium text-fg">{prompt.title}</h3>
        {prompt.pinned && (
          <IconButton
            icon="star"
            label={t.app.unfavorite}
            onClick={handleTogglePin}
            size="sm"
            variant="ghost"
            filled
            className="-my-1 text-yellow-500"
          />
        )}
      </div>

      <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted">{prompt.preview}</p>

      <div className="mt-1 flex h-6 items-center justify-between text-xs text-muted">
        <span>{formatDateTime(getPromptCardDate(prompt))}</span>
        <div
          className={`
            flex items-center gap-0.5 transition-opacity
            ${isMenuOpen || copied ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}
          `}
        >
          <button
            type="button"
            onClick={handleCopy}
            className={`
              inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors
              ${copied ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-high hover:text-fg'}
            `}
            aria-label={t.app.copyPromptContent}
            title={copied ? t.app.copied : t.app.copy}
          >
            <span className="material-symbols-outlined text-base">
              {copied ? 'check' : 'content_copy'}
            </span>
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!isMenuOpen);
              }}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-high hover:text-fg"
              aria-label={t.app.moreActions}
              title={t.app.moreActions}
            >
              <span className="material-symbols-outlined text-base">more_horiz</span>
            </button>
            {isMenuOpen && (
              <PromptCardActionsMenu
                isPinned={prompt.pinned}
                isSelected={false}
                locale={locale}
                onDelete={handleDelete}
                onEdit={handleEdit}
                onShare={handleShare}
                onTogglePin={handleMenuTogglePin}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
