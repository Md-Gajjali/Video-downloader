'use client';

import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-[calc(100%-2.5rem)] max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;
        const accentClass = isError
          ? 'text-red-600 border-red-200 bg-white/95'
          : isSuccess
            ? 'text-red-600 border-red-200 bg-white/95'
            : 'text-zinc-700 border-zinc-200 bg-white/95';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto animate-fade-up flex items-start gap-3 px-4 py-3 rounded-2xl border backdrop-blur-2xl shadow-xl shadow-red-900/10 ${accentClass}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isError ? 'text-red-600' : isSuccess ? 'text-emerald-600' : 'text-red-500'}`} />
            <p className="text-xs sm:text-sm font-medium text-zinc-800 leading-snug flex-1">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Close notification"
              className="text-zinc-400 hover:text-zinc-800 transition-colors p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
