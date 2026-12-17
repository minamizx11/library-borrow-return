"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Modal } from "./Modal";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "success";
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** กล่องยืนยันก่อนดำเนินการสำคัญ (ลบ / ปฏิเสธ / รับคืนที่มีค่าปรับ) */
export function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  tone = "primary",
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const buttonClass =
    tone === "danger" ? "btn-danger" : tone === "success" ? "btn-success" : "btn-primary";

  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={title}
      description={description}
      size="sm"
      closeOnOverlay={!loading}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={loading} className="btn-secondary">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} disabled={loading} className={buttonClass}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {loading ? "กำลังดำเนินการ..." : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2 leading-relaxed">
          {children ?? <p>กรุณาตรวจสอบข้อมูลก่อนยืนยัน เนื่องจากการดำเนินการนี้มีผลต่อข้อมูลในระบบทันที</p>}
        </div>
      </div>
    </Modal>
  );
}
