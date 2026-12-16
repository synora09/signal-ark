import type { ToastMessage } from '../types/network';
import { XIcon } from './Icons';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

const TONE_CLASSES: Record<ToastMessage['tone'], string> = {
  info: 'border-sky-500/40 bg-slate-900 text-sky-100',
  warning: 'border-amber-500/50 bg-slate-900 text-amber-100',
  success: 'border-emerald-500/40 bg-slate-900 text-emerald-100',
  danger: 'border-rose-500/50 bg-slate-900 text-rose-100',
};

/**
 * Dismissible status toast so every user action gives clear, immediate feedback.
 */
export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-2xl ${TONE_CLASSES[toast.tone]}`}
      >
        <p className="text-sm font-medium leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
