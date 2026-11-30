import { messages, type Locale } from '@/i18n';
import type { MarkdownEditorMode } from '@/components/markdown';

export type MarkdownViewMode = MarkdownEditorMode;

interface MarkdownModeToggleProps {
  locale?: Locale;
  mode: MarkdownViewMode;
  onModeChange: (mode: MarkdownViewMode) => void;
  /** sm 用于嵌在格式工具栏内部，按钮高度与工具栏对齐 */
  size?: 'md' | 'sm';
  className?: string;
}

const OPTIONS: Array<{
  mode: MarkdownViewMode;
  labelKey: 'liveMode' | 'sourceMode';
  icon: string;
}> = [
  { mode: 'live', labelKey: 'liveMode', icon: 'visibility' },
  { mode: 'source', labelKey: 'sourceMode', icon: 'text_fields' },
];

export function MarkdownModeToggle({
  locale = 'zh-CN',
  mode,
  onModeChange,
  size = 'md',
  className = '',
}: MarkdownModeToggleProps) {
  const t = messages[locale];
  const buttonSizeClass = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const containerClass =
    size === 'sm'
      ? 'inline-flex rounded-md bg-surface/70 p-0.5'
      : 'inline-flex rounded-lg border border-border bg-surface-container p-0.5';

  return (
    <div
      className={`${containerClass} ${className}`}
      role="group"
      aria-label={t.app.toggleMarkdownMode}
    >
      {OPTIONS.map((option) => {
        const isSelected = mode === option.mode;
        const label = t.app[option.labelKey];

        return (
          <button
            key={option.mode}
            type="button"
            data-mode={option.mode}
            aria-label={label}
            aria-pressed={isSelected}
            title={label}
            onClick={() => onModeChange(option.mode)}
            className={`
              inline-flex ${buttonSizeClass} items-center justify-center rounded-md
              transition-colors
              ${isSelected
                ? 'bg-accent text-white shadow-card'
                : 'text-muted hover:bg-surface-dim hover:text-fg'}
            `}
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              {option.icon}
            </span>
          </button>
        );
      })}
    </div>
  );
}
