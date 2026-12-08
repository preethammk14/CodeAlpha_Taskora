import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, WifiOff, RotateCcw } from 'lucide-react';
import type { ToastMessage } from '../types/taskora';

export interface ToastInput extends Omit<ToastMessage, 'id'> {
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
}

interface InternalToast extends ToastMessage {
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
}

interface ToastContextValue {
  pushToast: (toast: ToastInput) => void;
  isOffline: boolean;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<InternalToast[]>([]);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const pushToast = useCallback((toast: ToastInput) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, toast.onAction ? 6500 : 4200);
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      pushToast({
        type: 'success',
        title: 'Connection restored',
        description: 'Live workspace sync is back online.',
      });
    };
    const onOffline = () => {
      setIsOffline(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [pushToast]);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <ToastContext.Provider value={{ pushToast, isOffline }}>
      {children}

      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--color-warning)]/50 text-sm text-[var(--text-primary)] shadow-[var(--shadow-elevated)]"
        >
          <WifiOff className="w-4 h-4 text-[var(--color-warning)] shrink-0" />
          <span>You are offline. Changes will sync when reconnected.</span>
        </div>
      )}

      <div
        aria-live="polite"
        className="no-print fixed top-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] transition-all duration-200"
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] mt-0.5 shrink-0" />}
            {t.type === 'warning' && <AlertTriangle className="w-4 h-4 text-[var(--color-warning)] mt-0.5 shrink-0" />}
            {t.type === 'error' && <AlertTriangle className="w-4 h-4 text-[var(--color-danger)] mt-0.5 shrink-0" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-[var(--accent-text)] mt-0.5 shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)] leading-tight">{t.title}</p>
              {t.description && (
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-snug">{t.description}</p>
              )}
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    void t.onAction?.();
                    dismiss(t.id);
                  }}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t.actionLabel}</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
