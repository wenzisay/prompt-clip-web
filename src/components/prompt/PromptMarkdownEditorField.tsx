import { lazy, Suspense, useEffect, useState } from 'react';
import { messages, type Locale } from '@/i18n';
import { countChars } from '@/utils/markdown';
import type { MarkdownEditorMode } from '@/components/markdown';
import { MarkdownModeToggle, type MarkdownViewMode } from './MarkdownModeToggle';

const MarkdownLiveEditor = lazy(() =>
  import('@/components/markdown/MarkdownLiveEditor').then((module) => ({
    default: module.MarkdownLiveEditor,
  }))
);

interface PromptMarkdownEditorFieldProps {
  value: string;
  onChange: (value: string) => void;
  mode: MarkdownViewMode;
  onModeChange: (mode: MarkdownViewMode) => void;
  disabled?: boolean;
  initialIsFullscreen?: boolean;
  locale?: Locale;
}

export function PromptMarkdownEditorField({
  value,
  onChange,
  mode,
  onModeChange,
  disabled = false,
  initialIsFullscreen = false,
  locale = 'zh-CN',
}: PromptMarkdownEditorFieldProps) {
  const t = messages[locale];
  const [isFullscreen, setIsFullscreen] = useState(initialIsFullscreen);

  useEffect(() => {
    if (!isFullscreen) {
      return undefined;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isFullscreen]);

  const fullscreenLabel = isFullscreen ? t.app.exitFullscreen : t.app.fullscreenEdit;
  const fullscreenIcon = isFullscreen ? 'close_fullscreen' : 'open_in_full';
  const editorClassName = isFullscreen
    ? 'h-full min-h-0 flex-1'
    : 'min-h-[320px] flex-1';

  const toolbarControls = (
    <>
      <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
      <MarkdownModeToggle locale={locale} mode={mode} onModeChange={onModeChange} size="sm" />
      <button
        type="button"
        aria-label={fullscreenLabel}
        title={fullscreenLabel}
        onClick={() => setIsFullscreen((current) => !current)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-dim hover:text-fg"
      >
        <span className="material-symbols-outlined text-lg" aria-hidden="true">
          {fullscreenIcon}
        </span>
      </button>
    </>
  );

  return (
    <div
      className={
        isFullscreen
          ? 'prompt-markdown-editor-field--fullscreen fixed inset-0 z-[70] flex flex-col bg-surface p-4'
          : 'flex min-h-[360px] flex-1 flex-col'
      }
    >
      <Suspense
        fallback={
          <div
            className={`${editorClassName} flex items-center justify-center rounded-lg border border-[var(--border-strong)] bg-surface-container text-sm text-muted`}
          >
            {t.app.loading}
          </div>
        }
      >
        <MarkdownLiveEditor
          value={value}
          onChange={onChange}
          mode={mode as MarkdownEditorMode}
          disabled={disabled}
          ariaLabel={t.app.promptContent}
          placeholder={t.app.contentPlaceholder}
          locale={locale}
          className={editorClassName}
          toolbarEnd={toolbarControls}
        />
      </Suspense>

      <div className="mt-1 flex justify-end">
        <span className="text-xs text-muted">{t.app.characterCount(countChars(value))}</span>
      </div>
    </div>
  );
}
