/**
 * 未保存修改确认框：保存 / 不保存 / 取消
 *
 * 由 uiStore.pendingLeaveAction 驱动；Esc 由 useKeyboardShortcuts 统一处理为「取消」。
 */

import { useState } from 'react';
import { useTranslation } from '@/i18n';
import { useUIStore } from '@/stores/uiStore';
import { Modal } from '@/components/common';

export function UnsavedChangesModal() {
  const { t } = useTranslation();
  const isOpen = useUIStore((state) => state.pendingLeaveAction !== null);
  const resolvePendingLeave = useUIStore((state) => state.resolvePendingLeave);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await resolvePendingLeave('save');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => void resolvePendingLeave('cancel')}
      title={t.app.unsavedChangesTitle}
      maxWidth="sm"
      closeLabel={t.app.close}
      closeOnOverlayClick={!isSaving}
      closeOnEscape={false}
    >
      <div className="space-y-4">
        <p className="text-fg">{t.app.unsavedChangesMessage}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => void resolvePendingLeave('cancel')}
            disabled={isSaving}
            className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-surface-dim disabled:opacity-50"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() => void resolvePendingLeave('discard')}
            disabled={isSaving}
            className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {t.app.discardChanges}
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? t.app.saving : t.app.save}
          </button>
        </div>
      </div>
    </Modal>
  );
}
