import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { ConfirmDialogState } from '../types';

interface ConfirmDialogProps {
  state: ConfirmDialogState;
  onClose: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ state, onClose }) => {
  const [submitting, setSubmitting] = useState(false);

  if (!state.isOpen) return null;

  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      await state.onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1621]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                state.destructive
                  ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                  : 'bg-[#3390EC]/12 text-[#3390EC] dark:bg-[#2B5278]/50 dark:text-[#6AB2F2]'
              }`}
            >
              {state.destructive ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3
                id="confirm-dialog-title"
                className="text-base font-semibold text-[#1C2733] dark:text-[#F5F5F5]"
              >
                {state.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full p-1.5 text-[#707579] hover:bg-[#F1F4F7] hover:text-[#1C2733] dark:text-[#7F91A4] dark:hover:bg-[#242F3D] dark:hover:text-[#F5F5F5] transition-colors"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-4">
          <p className="text-sm text-[#707579] dark:text-[#AAB8C5] leading-relaxed">
            {state.description}
          </p>

          {state.affectedItems && state.affectedItems.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] p-3 max-h-36 overflow-y-auto">
              <div className="text-xs font-medium text-[#707579] dark:text-[#7F91A4] mb-1.5">
                Affected items ({state.affectedItems.length})
              </div>
              <ul className="space-y-1 text-xs text-[#1C2733] dark:text-[#F5F5F5]">
                {state.affectedItems.slice(0, 6).map((item, idx) => (
                  <li key={idx} className="truncate">
                    • {item}
                  </li>
                ))}
                {state.affectedItems.length > 6 && (
                  <li className="text-[#707579] dark:text-[#7F91A4]">
                    + {state.affectedItems.length - 6} more item(s)
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#DFE5EC] dark:border-[#232E3C] bg-[#F8FAFC] dark:bg-[#141D26] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium rounded-xl text-[#3390EC] dark:text-[#6AB2F2] hover:bg-[#3390EC]/10 dark:hover:bg-[#242F3D] transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`px-4 py-2 text-sm font-semibold rounded-xl text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              state.destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#3390EC] hover:bg-[#277ED6]'
            }`}
          >
            {submitting ? 'Processing...' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
