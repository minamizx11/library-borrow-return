"use client";

import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { useEffect, type ReactNode } from "react";

type Variant = "primary" | "danger" | "success" | "warning";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: Variant;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

const VARIANT_CONFIG: Record<
  Variant,
  { icon: ReactNode; iconWrap: string; confirmButton: string }
> = {
  primary: {
    icon: <Info className="h-5 w-5" aria-hidden="true" />,
    iconWrap: "bg-primary-soft text-primary",
    confirmButton: "bg-primary text-white hover:bg-primary-hover",
  },
  danger: {
    icon: <AlertTriangle className="h-5 w-5" aria-hidden="true" />,
    iconWrap: "bg-status-red text-status-redText",
    confirmButton: "bg-[#B91C1C] text-white hover:bg-[#991B1B]",
  },
  warning: {
    icon: <AlertTriangle className="h-5 w-5" aria-hidden="true" />,
    iconWrap: "bg-status-amber text-status-amberText",
    confirmButton: "bg-[#B45309] text-white hover:bg-[#92400E]",
  },
  success: {
    icon: <CheckCircle2 className="h-5 w-5" aria-hidden="true" />,
    iconWrap: "bg-status-green text-status-greenText",
    confirmButton: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
};

/**
 * Confirmation Dialog สำหรับปุ่มที่เปลี่ยนสถานะสำคัญ
 * (ลบหนังสือ, ปฏิเสธคำขอ, รับคืนที่มีค่าปรับ ฯลฯ)
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  variant = "primary",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const config = VARIANT_CONFIG[variant];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="relative w-full max-w-md animate-scale-in rounded-xl bg-white p-6 shadow-lift"
      >
        <div className="flex items-start gap-4">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${config.iconWrap}`}>
            {config.icon}
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-dialog-title" className="font-display text-lg font-bold leading-snug text-ink">
              {title}
            </h2>
            {description ? (
              <div className="mt-1.5 text-sm leading-relaxed text-ink-muted">{description}</div>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-canvas disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-70 ${config.confirmButton}`}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {loading ? "กำลังดำเนินการ..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
