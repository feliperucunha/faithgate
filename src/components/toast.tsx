"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

// ---------------------------------------------------------------------------
// A very small toast system. Server Actions return plain objects, and client
// components hand the interesting ones to `toast()` — streak advances,
// achievement unlocks, "saved" confirmations.
// ---------------------------------------------------------------------------

export type Toast = {
  id: number;
  title: string;
  description?: string;
  emoji?: string;
  /** Celebration toasts get the gold treatment and linger a little longer. */
  celebrate?: boolean;
};

type ToastInput = Omit<Toast, "id">;

const ToastContext = createContext<(t: ToastInput) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((input: ToastInput) => {
    // Date.now() is only used as a monotonic-enough id for the keyed list.
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { ...input, id }]);
    setTimeout(
      () => setToasts((current) => current.filter((t) => t.id !== id)),
      input.celebrate ? 5200 : 3400,
    );
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={[
              "animate-rise pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur",
              t.celebrate
                ? "border-amber-glow/40 bg-amber-wash text-ink"
                : "border-line bg-surface text-ink",
            ].join(" ")}
          >
            {t.emoji ? (
              <span className="animate-pop text-xl leading-none" aria-hidden>
                {t.emoji}
              </span>
            ) : null}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description ? (
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{t.description}</p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
