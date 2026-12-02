import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { PendingMutation } from '../types/roster';

interface ConfirmSheetActionModalProps {
  mutation: PendingMutation | null;
  isExecuting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmSheetActionModal: React.FC<ConfirmSheetActionModalProps> = ({
  mutation,
  isExecuting,
  error,
  onConfirm,
  onCancel,
}) => {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mutation) return;
    const timer = window.setTimeout(() => {
      confirmButtonRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExecuting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mutation, isExecuting, onCancel]);

  if (!mutation) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-sheet-action-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                mutation.isDestructive
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
              }`}
            >
              {mutation.isDestructive ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="confirm-sheet-action-title"
                className="font-display text-lg font-semibold text-slate-900"
              >
                {mutation.title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {mutation.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isExecuting}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <p className="text-xs font-medium text-slate-500">Google Sheets Update</p>
          <p className="mt-1 font-mono text-xs leading-relaxed text-slate-800 break-words">
            {mutation.targetSummary}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isExecuting}
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            ref={confirmButtonRef}
            type="button"
            onClick={onConfirm}
            disabled={isExecuting}
            className={`min-h-[42px] rounded-lg px-5 py-2 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0 ${
              mutation.isDestructive
                ? 'bg-amber-700 hover:bg-amber-800'
                : 'bg-blue-700 hover:bg-blue-800'
            }`}
          >
            {isExecuting ? 'Updating Sheet...' : mutation.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
