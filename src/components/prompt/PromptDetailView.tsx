/**
 * Prompt 只读详情内容：标题、标签、信息行、正文、批注
 *
 * 不含头部操作按钮（编辑/分享/复制），由外层容器提供。
 */

import { useEffect, useRef, useState } from 'react';
import { messages, useTranslation, type Locale } from '@/i18n';
import { usePromptStore } from '@/stores/promptStore';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useAnnotationStore } from '@/stores/annotationStore';
import { useUIStore } from '@/stores/uiStore';
import { countChars } from '@/utils/markdown';
import { PromptService } from '@/services/promptService';
import { fileRepository } from '@/services/fileRepository';
import { TagSelect } from '@/components/tag';
import type { Prompt } from '@/types/prompt';
import { HistoryModal } from './HistoryModal';
import { AnnotationPanel } from './AnnotationPanel';
import { MarkdownDetailModeToggle, type MarkdownDetailViewMode } from './MarkdownDetailModeToggle';
import { MarkdownTextView } from './MarkdownTextView';
import { PromptContent } from './PromptContent';

export interface PromptDetailViewProps {
  prompt: Prompt;
  /** 双击正文进入编辑 */
  onEdit?: () => void;
}

export function PromptDetailView({ prompt, onEdit }: PromptDetailViewProps) {
  const { locale, t } = useTranslation();
  const updatePrompt = usePromptStore((state) => state.updatePrompt);
  const workspace = useFileStore((state) => state.workspace);
  const isHistoryEnabled = useSettingsStore((state) => state.historySettings.enabled);
  const annotationPromptId = useAnnotationStore((state) => state.promptId);
  const annotationCount = useAnnotationStore((state) => state.annotations.length);
  const addToast = useUIStore((state) => state.addToast);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isUpdatingTags, setIsUpdatingTags] = useState(false);
  const [contentMode, setContentMode] = useState<MarkdownDetailViewMode>('preview');
  const annotationSectionRef = useRef<HTMLDivElement | null>(null);

  const promptAnnotationCount = annotationPromptId === prompt.id ? annotationCount : 0;

  // 选中未加载 content 的 prompt 时，自动补全
  useEffect(() => {
    if (prompt.isContentLoaded) return;
    if (!workspace) return;
    let cancelled = false;
    PromptService.ensureContent(fileRepository, workspace, prompt)
      .then((full) => {
        if (cancelled) return;
        updatePrompt(full);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error('Failed to load prompt content:', error);
      });
    return () => {
      cancelled = true;
    };
  }, [prompt, workspace, updatePrompt]);

  const handleTogglePin = async () => {
    if (!workspace) return;
    const updated = await PromptService.togglePinned(fileRepository, workspace, prompt);
    updatePrompt(updated);
  };

  const handleTagsChange = async (nextTags: string[]) => {
    if (!workspace || isUpdatingTags) return;
    setIsUpdatingTags(true);
    try {
      const updated = await PromptService.updatePromptTags(
        fileRepository,
        workspace,
        prompt,
        nextTags
      );
      updatePrompt(updated);
    } catch (error) {
      console.error('Failed to update prompt tags:', error);
      addToast({
        type: 'error',
        message: t.app.tagUpdateFailed,
        duration: 3000,
      });
    } finally {
      setIsUpdatingTags(false);
    }
  };

  const handleScrollToAnnotations = () => {
    annotationSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return (
    <>
      <article className="mx-auto w-full max-w-[860px] px-6 pb-10 pt-6">
        <h1 className="mb-3 text-xl font-semibold leading-tight tracking-normal text-fg">
          {prompt.title}
        </h1>

        {/* 标签：查看态可直接原地增删 */}
        <div className="mb-5">
          <TagSelect
            selectedTags={prompt.tags}
            readOnly={!workspace}
            disabled={isUpdatingTags}
            onChange={(nextTags) => void handleTagsChange(nextTags)}
          />
        </div>

        {/* 元数据 */}
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border pb-5 text-xs leading-none text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-lg">description</span>
            {t.app.characterCount(countChars(prompt.content))}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-lg">schedule</span>
            {t.app.usageCount(prompt.copyCount)}
          </span>
          <button
            type="button"
            onClick={handleTogglePin}
            className="inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-fg"
            aria-label={prompt.pinned ? t.app.unfavorite : t.app.favorite}
            title={prompt.pinned ? t.app.unfavorite : t.app.favorite}
          >
            <span
              className={`
                material-symbols-outlined text-lg
                ${prompt.pinned ? 'text-yellow-500' : 'text-muted'}
              `}
            >
              {prompt.pinned ? 'star' : 'star_border'}
            </span>
            {prompt.pinned ? t.app.favorited : t.app.notFavorited}
          </button>
          <AnnotationSummaryIndicator
            count={promptAnnotationCount}
            locale={locale}
            onClick={handleScrollToAnnotations}
          />
          <HistoryAction
            isHistoryEnabled={isHistoryEnabled}
            locale={locale}
            onOpen={() => setIsHistoryOpen(true)}
          />
        </div>

        <PromptContentView
          content={prompt.content}
          locale={locale}
          mode={contentMode}
          onModeChange={setContentMode}
          onContentDoubleClick={onEdit}
        />

        <div ref={annotationSectionRef}>
          <AnnotationPanel promptId={prompt.id} workspace={workspace} />
        </div>
      </article>

      <HistoryModal
        isOpen={isHistoryOpen}
        prompt={prompt}
        onClose={() => setIsHistoryOpen(false)}
      />
    </>
  );
}

interface AnnotationSummaryIndicatorProps {
  count: number;
  locale?: Locale;
  onClick: () => void;
}

export function AnnotationSummaryIndicator({
  count,
  locale = 'zh-CN',
  onClick,
}: AnnotationSummaryIndicatorProps) {
  const t = messages[locale];
  const label = count > 0 ? t.app.annotationSummary(count) : t.app.noAnnotationSummary;

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-fg"
      aria-label={label}
      title={label}
    >
      <span className="material-symbols-outlined text-lg">chat_bubble</span>
      {label}
    </button>
  );
}

interface HistoryActionProps {
  isHistoryEnabled: boolean;
  locale?: Locale;
  onOpen: () => void;
}

export function HistoryAction({
  isHistoryEnabled,
  locale = 'zh-CN',
  onOpen,
}: HistoryActionProps) {
  const t = messages[locale];

  if (!isHistoryEnabled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-fg"
      aria-label={t.app.viewHistory}
      title={t.app.viewHistory}
    >
      <span className="material-symbols-outlined text-lg">history</span>
      {t.app.historyVersions}
    </button>
  );
}

interface PromptContentViewProps {
  content: string;
  locale?: Locale;
  mode: MarkdownDetailViewMode;
  onModeChange: (mode: MarkdownDetailViewMode) => void;
  /** 双击正文回调（查看态传入，双击即进入编辑） */
  onContentDoubleClick?: () => void;
}

export function PromptContentView({
  content,
  locale = 'zh-CN',
  mode,
  onModeChange,
  onContentDoubleClick,
}: PromptContentViewProps) {
  const t = messages[locale];

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-fg">{t.app.content}</h2>
        <MarkdownDetailModeToggle locale={locale} mode={mode} onModeChange={onModeChange} />
      </div>

      <div
        data-testid="prompt-content-view-body"
        onDoubleClick={onContentDoubleClick}
        title={onContentDoubleClick ? t.app.doubleClickToEdit : undefined}
      >
        {mode === 'text' ? (
          <MarkdownTextView content={content} />
        ) : (
          <PromptContent content={content} className="prompt-detail-content" />
        )}
      </div>
    </>
  );
}
