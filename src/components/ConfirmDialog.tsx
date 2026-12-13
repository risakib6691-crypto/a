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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                state.destructive
                  ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                  : 'bg-[#6001D2]/10 text-[#6001D2] dark:bg-purple-950/60 dark:text-purple-300'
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
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {state.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {state.description}
          </p>

          {state.affectedItems && state.affectedItems.length > 0 && (
            <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 max-h-36 overflow-y-auto">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Affected items ({state.affectedItems.length})
              </div>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                {state.affectedItems.slice(0, 6).map((item, idx) => (
                  <li key={idx} className="truncate">
                    • {item}
                  </li>
                ))}
                {state.affectedItems.length > 6 && (
                  <li className="text-slate-500 dark:text-slate-400">
                    + {state.affectedItems.length - 6} more item(s)
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`px-4 py-2 text-sm font-semibold rounded-lg text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              state.destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#6001D2] hover:bg-[#4E01AA]'
            }`}
          >
            {submitting ? 'Processing...' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
