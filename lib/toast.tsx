import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export type ToastVariant = 'success' | 'info' | 'error';

export interface ToastItem {
  readonly id: number;
  readonly message: string;
  readonly variant: ToastVariant;
  readonly durationMs: number;
}

export interface ShowToastOptions {
  readonly message: string;
  readonly variant?: ToastVariant;
  readonly durationMs?: number;
}

export interface ToastContextValue {
  readonly activeToast: ToastItem | null;
  readonly liveAnnouncement: string;
  readonly showToast: (options: ShowToastOptions | string) => void;
  readonly dismissToast: () => void;
}

const DEFAULT_TOAST_DURATION_MS = 3800;

type ToastListener = (options: ShowToastOptions) => void;
const toastListeners = new Set<ToastListener>();
let nextToastId = 1;

function normalizeToastOptions(
  input: ShowToastOptions | string
): ShowToastOptions {
  if (typeof input === 'string') {
    return {
      message: input,
      variant: 'success',
      durationMs: DEFAULT_TOAST_DURATION_MS,
    };
  }
  return {
    message: input.message,
    variant: input.variant ?? 'success',
    durationMs: input.durationMs ?? DEFAULT_TOAST_DURATION_MS,
  };
}

/**
 * Dispara um toast flutuante global de qualquer tela ou serviço.
 * Seguro em testes isolados onde `<ToastProvider>` não esteja montado.
 */
export function showAppToast(input: ShowToastOptions | string): void {
  const normalized = normalizeToastOptions(input);
  if (!normalized.message.trim()) return;
  for (const listener of toastListeners) {
    listener(normalized);
  }
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [activeToast, setActiveToast] = useState<ToastItem | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setActiveToast(null);
    setLiveAnnouncement('');
  }, [clearTimer]);

  const enqueueToast = useCallback(
    (input: ShowToastOptions | string) => {
      const normalized = normalizeToastOptions(input);
      const trimmed = normalized.message.trim();
      if (!trimmed) return;

      clearTimer();
      const id = nextToastId;
      nextToastId += 1;

      const durationMs = normalized.durationMs ?? DEFAULT_TOAST_DURATION_MS;
      const nextItem: ToastItem = {
        id,
        message: trimmed,
        variant: normalized.variant ?? 'success',
        durationMs,
      };

      setActiveToast(nextItem);
      setLiveAnnouncement(trimmed);

      if (durationMs > 0) {
        timerRef.current = setTimeout(() => {
          setActiveToast((current) => (current?.id === id ? null : current));
          setLiveAnnouncement('');
          timerRef.current = null;
        }, durationMs);
      }
    },
    [clearTimer]
  );

  useEffect(() => {
    const listener: ToastListener = (opts) => {
      enqueueToast(opts);
    };
    toastListeners.add(listener);
    return () => {
      toastListeners.delete(listener);
      clearTimer();
    };
  }, [clearTimer, enqueueToast]);

  const value = useMemo<ToastContextValue>(
    () => ({
      activeToast,
      liveAnnouncement,
      showToast: enqueueToast,
      dismissToast,
    }),
    [activeToast, dismissToast, enqueueToast, liveAnnouncement]
  );

  return (
    <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (ctx) {
    return ctx;
  }
  return {
    activeToast: null,
    liveAnnouncement: '',
    showToast: showAppToast,
    dismissToast: () => undefined,
  };
}
