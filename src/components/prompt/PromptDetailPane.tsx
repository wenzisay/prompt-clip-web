/**
 * 两栏布局右侧详情区：固定头部 + 内容
 */

import { useEffect, useState } from 'react';
import { useTranslation } from '@/i18n';
import { useUIStore } from '@/stores/uiStore';
import { usePromptStore } from '@/stores/promptStore';
import { useFileStore } from '@/stores/fileStore';
import { PromptDetailView } from './PromptDetailView';
import { copyPromptToClipboard } from './PromptCard';
import { PromptEditForm } from './PromptEditForm';

const SECONDARY_BUTTON_CLASS =
  'inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-surface px-3 text-sm font-medium text-fg shadow-card transition-colors hover:bg-surface-dim';

export function PromptDetailPane() {
  const { t } = useTranslation();
  const selectedPromptId = useUIStore((state) => state.selectedPromptId);
  const closeDetail = useUIStore((state) => state.closeDetail);
  const detailMode = useUIStore((state) => state.detailMode);
  const selectedPrompt = usePromptStore(
    (state) => state.prompts.find((prompt) => prompt.id === selectedPromptId) ?? null
  );
  const workspace = useFileStore((state) => state.workspace);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!selectedPrompt) return;
    try {
      await copyPromptToClipboard({
        prompt: selectedPrompt,
        workspace,
        onCopied: () => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        },
      });
    } catch (error) {
      console.error('复制失败:', error);
    }
  };

  const handleEdit = () => {
    if (!selectedPrompt) return;
    useUIStore.getState().startEditPrompt(selectedPrompt.id);
  };

  const handleShare = () => {
    if (!selectedPrompt) return;
    useUIStore.getState().openShareModal(selectedPrompt.id);
  };

  // 兜底：只读态下当前条已不存在（例如编辑时源文件被外部删除后取消），选第一条或回网格
  const isPromptLoading = usePromptStore((state) => state.isLoading);
  const isSelectedMissing =
    detailMode === 'view' && selectedPromptId !== null && selectedPrompt === null;
  useEffect(() => {
    if (!isSelectedMissing || isPromptLoading) return;
    const firstId = usePromptStore.getState().filteredPrompts[0]?.id ?? null;
    useUIStore.getState().selectAfterRemoval(firstId);
  }, [isSelectedMissing, isPromptLoading]);

  const handleCancelEdit = () => {
    const ui = useUIStore.getState();
    // 源文件已被删除时无法保存，取消不再弹「是否保存」
    if (detailMode === 'edit' && selectedPrompt === null) {
      ui.setEditorDirty(false);
    }
    ui.requestLeaveEdit(() => undefined);
  };

  if (detailMode !== 'view') {
    return (
      <PromptEditForm
        key={`${detailMode}-${detailMode === 'edit' ? selectedPromptId : 'new'}`}
        mode={detailMode}
        promptId={detailMode === 'edit' ? selectedPromptId : null}
        onSaved={(prompt) => useUIStore.getState().finishEdit(prompt.id)}
        onCancel={handleCancelEdit}
      />
    );
  }

  return (
    <section className="flex h-full min-w-0 flex-col bg-surface">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
        <button
          type="button"
          onClick={closeDetail}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-muted transition-colors hover:bg-surface-dim hover:text-fg"
          aria-label={t.app.backToGrid}
          title={t.app.backToGrid}
        >
          <span className="material-symbols-outlined text-xl">arrow_back</span>
          <span className="hidden sm:inline">{t.app.backToGrid}</span>
        </button>

        {selectedPrompt && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleEdit} className={SECONDARY_BUTTON_CLASS}>
              <span className="material-symbols-outlined text-xl">edit</span>
              {t.app.edit}
            </button>
            <button type="button" onClick={handleShare} className={SECONDARY_BUTTON_CLASS}>
              <span className="material-symbols-outlined text-xl">ios_share</span>
              {t.app.sharePrompt}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-sm font-medium text-white shadow-card transition-opacity hover:opacity-90"
            >
              <span className="material-symbols-outlined text-xl">
                {copied ? 'check' : 'content_copy'}
              </span>
              {copied ? t.app.copied : t.app.copy}
            </button>
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="prompt-detail-scroll">
        {selectedPrompt ? (
          <PromptDetailView key={selectedPrompt.id} prompt={selectedPrompt} onEdit={handleEdit} />
        ) : (
          <p className="p-6 text-muted">{t.app.noPromptSelected}</p>
        )}
      </div>
    </section>
  );
}
