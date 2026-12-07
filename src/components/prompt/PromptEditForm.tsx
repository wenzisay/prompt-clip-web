/**
 * Prompt 编辑/新建表单（两栏布局右侧原地编辑）
 *
 * 草稿留在组件内部；只把「是否有改动」和「保存函数」上报到 uiStore，
 * 方便侧栏、命令面板、快捷键等外部入口在离开前检查并触发保存。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/i18n';
import { useUIStore } from '@/stores/uiStore';
import { usePromptStore } from '@/stores/promptStore';
import { useFileStore } from '@/stores/fileStore';
import { TagSelect } from '@/components/tag';
import { PromptService } from '@/services/promptService';
import { fileRepository } from '@/services/fileRepository';
import { validatePromptTitleForFilename } from '@/utils/id';
import { formatSaveErrorMessage } from '@/utils/errorMessage';
import type { Prompt } from '@/types/prompt';
import { type MarkdownViewMode } from './MarkdownModeToggle';
import { PromptMarkdownEditorField } from './PromptMarkdownEditorField';

export interface PromptEditFormProps {
  mode: 'create' | 'edit';
  /** 编辑模式下的 Prompt ID */
  promptId: string | null;
  onSaved: (prompt: Prompt) => void;
  onCancel: () => void;
}

interface DraftValues {
  title: string;
  content: string;
  tags: string[];
}

function isSameDraft(a: DraftValues, b: DraftValues): boolean {
  return (
    a.title === b.title &&
    a.content === b.content &&
    a.tags.length === b.tags.length &&
    a.tags.every((tag, index) => tag === b.tags[index])
  );
}

function getInitialDraft(mode: 'create' | 'edit', promptId: string | null): DraftValues {
  const promptState = usePromptStore.getState();
  if (mode === 'edit') {
    const prompt = promptState.prompts.find((item) => item.id === promptId);
    return prompt
      ? { title: prompt.title, content: prompt.content, tags: prompt.tags }
      : { title: '', content: '', tags: [] };
  }
  const activeTag = promptState.filter.tag;
  return { title: '', content: '', tags: activeTag ? [activeTag] : [] };
}

export function PromptEditForm({ mode, promptId, onSaved, onCancel }: PromptEditFormProps) {
  const { locale, t } = useTranslation();
  const setEditorDirty = useUIStore((state) => state.setEditorDirty);
  const setEditorSaveHandler = useUIStore((state) => state.setEditorSaveHandler);
  const addPrompt = usePromptStore((state) => state.addPrompt);
  const updatePrompt = usePromptStore((state) => state.updatePrompt);
  const deletePrompt = usePromptStore((state) => state.deletePrompt);
  const editingPrompt = usePromptStore((state) =>
    mode === 'edit' ? (state.prompts.find((prompt) => prompt.id === promptId) ?? null) : null
  );
  const workspace = useFileStore((state) => state.workspace);

  const [initialDraft] = useState(() => getInitialDraft(mode, promptId));
  const baselineRef = useRef<DraftValues>(initialDraft);
  const [title, setTitle] = useState(initialDraft.title);
  const [content, setContent] = useState(initialDraft.content);
  const [tags, setTags] = useState<string[]>(initialDraft.tags);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editorMode, setEditorMode] = useState<MarkdownViewMode>('live');
  const hasUserEditedRef = useRef(false);

  const isSourceDeleted = mode === 'edit' && editingPrompt === null;

  // 编辑懒加载的 prompt：后台补全正文；用户已经开始输入则不覆盖
  const needsContent = mode === 'edit' && editingPrompt !== null && !editingPrompt.isContentLoaded;
  useEffect(() => {
    if (!needsContent || !workspace) return;
    const prompt = usePromptStore.getState().prompts.find((item) => item.id === promptId);
    if (!prompt) return;
    let cancelled = false;
    PromptService.ensureContent(fileRepository, workspace, prompt)
      .then((full) => {
        if (cancelled) return;
        if (!hasUserEditedRef.current) {
          setContent(full.content);
          baselineRef.current = { ...baselineRef.current, content: full.content };
        }
        updatePrompt(full);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('Failed to load prompt content for edit:', err);
      });
    return () => {
      cancelled = true;
    };
    // 只在挂载时补全一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 上报是否有未保存修改
  const isDirty = !isSameDraft({ title, content, tags }, baselineRef.current);
  useEffect(() => {
    setEditorDirty(isDirty);
  }, [isDirty, setEditorDirty]);

  const save = async (): Promise<boolean> => {
    setError(null);

    if (isSourceDeleted) {
      setError(t.app.sourceFileDeleted);
      return false;
    }

    if (!title.trim()) {
      setError(t.app.enterTitle);
      return false;
    }

    const titleError = validatePromptTitleForFilename(title);
    if (titleError) {
      setError(titleError);
      return false;
    }

    if (!content.trim()) {
      setError(t.app.enterContent);
      return false;
    }

    if (!workspace) {
      setError(t.app.noWorkspace);
      return false;
    }

    setIsSaving(true);
    try {
      let saved: Prompt;
      if (mode === 'edit' && editingPrompt) {
        saved = await PromptService.updatePrompt(fileRepository, workspace, editingPrompt, {
          id: editingPrompt.id,
          title: title.trim(),
          content: content.trim(),
          tags,
        });
        if (saved.id !== editingPrompt.id) {
          deletePrompt(editingPrompt.id);
          addPrompt(saved);
        } else {
          updatePrompt(saved);
        }
      } else {
        saved = await PromptService.createPrompt(fileRepository, workspace, {
          title: title.trim(),
          content: content.trim(),
          tags,
        });
        addPrompt(saved);
      }
      baselineRef.current = { title, content, tags };
      setEditorDirty(false);
      onSaved(saved);
      return true;
    } catch (err) {
      setError(formatSaveErrorMessage(err));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // 保存函数通过 ref 保持最新，注册给 uiStore 的是稳定的包装函数
  const saveRef = useRef(save);
  saveRef.current = save;
  const stableSave = useCallback(() => saveRef.current(), []);
  useEffect(() => {
    setEditorSaveHandler(stableSave);
    return () => {
      setEditorSaveHandler(null);
      setEditorDirty(false);
    };
  }, [setEditorDirty, setEditorSaveHandler, stableSave]);

  const markEdited = () => {
    hasUserEditedRef.current = true;
    if (error && !isSourceDeleted) setError(null);
  };

  return (
    <section className="flex h-full min-w-0 flex-col bg-surface" data-testid="prompt-edit-form">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
        <h2 className="truncate text-base font-semibold text-fg">
          {mode === 'edit' ? t.app.editPrompt : t.app.createPromptTitle}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-medium text-fg rounded-lg hover:bg-surface-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={isSaving || isSourceDeleted}
            className="px-4 py-2 text-sm font-medium text-white bg-accent rounded-lg hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isSaving ? (
              <>
                <span className="material-symbols-outlined text-lg animate-spin">refresh</span>
                {t.app.saving}
              </>
            ) : mode === 'edit' ? (
              t.app.save
            ) : (
              t.app.create
            )}
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-[860px] flex-col gap-2.5 px-6 pb-8 pt-5">
          {isSourceDeleted && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
            >
              <span className="material-symbols-outlined text-lg">warning</span>
              {t.app.sourceFileDeleted}
            </div>
          )}

          {error && !isSourceDeleted && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
              {error}
            </div>
          )}

          {/* 标题：与只读详情页 h1 对齐的无边框大字号；接近上限时才显示字数 */}
          <div className="flex items-baseline gap-2">
            <input
              id="prompt-title"
              type="text"
              aria-label={t.app.title}
              value={title}
              onChange={(e) => {
                markEdited();
                setTitle(e.target.value);
              }}
              placeholder={t.app.titlePlaceholder}
              maxLength={120}
              className="w-full bg-transparent text-xl font-semibold leading-tight tracking-normal text-fg placeholder:text-muted/60 focus:outline-none disabled:opacity-60"
              autoFocus={mode === 'create'}
              disabled={isSaving}
            />
            {title.trim().length >= 100 && (
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {title.trim().length}/120
              </span>
            )}
          </div>

          {/* 标签：紧跟标题，底部分隔线区分元信息与正文 */}
          <div className="border-b border-border pb-3">
            <TagSelect
              selectedTags={tags}
              onChange={(next) => {
                markEdited();
                setTags(next);
              }}
            />
          </div>

          <PromptMarkdownEditorField
            value={content}
            onChange={(value) => {
              markEdited();
              setContent(value);
            }}
            mode={editorMode}
            onModeChange={setEditorMode}
            disabled={isSaving}
            locale={locale}
          />
        </div>
      </div>
    </section>
  );
}
