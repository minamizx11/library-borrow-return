"use client";

import { BookPlus, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./Toast";

type BorrowButtonProps = {
  bookId: number;
  disabled: boolean;
  disabledReason?: string;
  alreadyRequested?: boolean;
};

/** ปุ่มส่งคำขอยืมหนังสือในหน้ารายละเอียดหนังสือ */
export function BorrowButton({ bookId, disabled, disabledReason, alreadyRequested = false }: BorrowButtonProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function handleBorrow() {
    if (disabled || loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/student/borrows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast(data.error ?? "ส่งคำขอยืมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
        router.refresh();
        return;
      }
      toast(data.message ?? "ส่งคำขอยืมเรียบร้อยแล้ว", "success");
      router.refresh();
    } catch {
      toast("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleBorrow}
        disabled={disabled || loading}
        className="btn-primary w-full py-3 text-[15px]"
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : disabled || alreadyRequested ? (
          <Lock className="h-4 w-4" aria-hidden="true" />
        ) : (
          <BookPlus className="h-5 w-5" aria-hidden="true" />
        )}
        {loading ? "กำลังส่งคำขอยืม..." : alreadyRequested ? "ส่งคำขอยืมแล้ว" : "ส่งคำขอยืม"}
      </button>

      {disabled && disabledReason ? (
        <p className="mt-2.5 rounded-lg bg-status-amber/70 px-3 py-2 text-xs leading-relaxed text-status-amberText">
          {disabledReason}
        </p>
      ) : null}

      {!disabled ? (
        <p className="mt-2.5 text-center text-xs leading-relaxed text-ink-muted">
          เมื่อส่งคำขอแล้ว กรุณารอผู้ดูแลระบบอนุมัติ กำหนดคืน 7 วันนับจากวันที่อนุมัติ
        </p>
      ) : null}
    </div>
  );
}
