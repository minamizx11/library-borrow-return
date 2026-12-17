"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastType = "success" | "error" | "warning" | "info";

type ToastItem = {
  id: number;
  message: string;
  type: ToastType;
};

type ToastContextValue = {
  toast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const STYLES: Record<
  ToastType,
  { container: string; icon: ReactNode; bar: string }
> = {
  success: {
    container: "border-emerald-200 bg-emerald-50/95 text-emerald-900",
    icon: <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />,
    bar: "bg-emerald-500",
  },
  error: {
    container: "border-red-200 bg-red-50/95 text-red-900",
    icon: <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />,
    bar: "bg-red-500",
  },
  warning: {
    container: "border-amber-200 bg-amber-50/95 text-amber-900",
    icon: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />,
    bar: "bg-amber-500",
  },
  info: {
    container: "border-sky-200 bg-sky-50/95 text-sky-900",
    icon: <Info className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />,
    bar: "bg-sky-500",
  },
};

/**
 * Provider สำหรับ Toast Notification มุมขวาบน (ตาม ui-ux.md)
 * ใช้งาน: const { success, error } = useToast();
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counterRef = useRef(0);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const remove = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) clearTimeout(timer);
    timersRef.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = "info") => {
      counterRef.current += 1;
      const id = counterRef.current;
      setToasts((current) => [...current.slice(-3), { id, message, type }]);
      const timer = setTimeout(() => remove(id), type === "error" ? 6000 : 4500);
      timersRef.current.set(id, timer);
    },
    [remove],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      toast,
      success: (message) => toast(message, "success"),
      error: (message) => toast(message, "error"),
      warning: (message) => toast(message, "warning"),
      info: (message) => toast(message, "info"),
    }),
    [toast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5"
      >
        {toasts.map((item) => {
          const style = STYLES[item.type];
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border px-4 py-3.5 pr-10 text-sm shadow-lift backdrop-blur-md animate-toast-in ${style.container}`}
            >
              <span className={`absolute inset-y-0 left-0 w-1 ${style.bar}`} aria-hidden="true" />
              {style.icon}
              <p className="pt-0.5 leading-relaxed">{item.message}</p>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label="ปิดการแจ้งเตือน"
                className="absolute right-2.5 top-2.5 rounded-md p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast ต้องถูกเรียกใช้ภายใน <ToastProvider>");
  }
  return context;
}
