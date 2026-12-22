"use client";

import { CalendarClock, CircleCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/providers/ToastProvider";
import { sendJson } from "@/lib/http";

type RenewResponse = {
  ok: true;
  message: string;
  record: {
    id: number;
    dueDate: string;
    dueDateLabel: string;
    renewCount: number;
    renewedAt: string;
    renewedDays: number;
  };
};

type RenewBorrowControlProps = {
  recordId: number;
  bookTitle: string;
  dueDateIso: string | null;
  dueDateLabel: string;
  renewDays: number;
  renewCount: number;
  status: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const longDateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

/** คำนวณและจัดรูปแบบวันครบกำหนดใหม่ล่วงหน้าเพื่อแสดงใน Dialog ยืนยัน */
function previewNewDueDate(dueDateIso: string | null, renewDays: number): string {
  if (!dueDateIso) return "-";
  const current = new Date(dueDateIso);
  if (Number.isNaN(current.getTime())) return "-";
  return longDateFormatter.format(new Date(current.getTime() + renewDays * DAY_MS));
}

/**
 * ปุ่ม "ต่อเวลาการยืม (+N วัน)" พร้อม Dialog ยืนยันสำหรับรายการที่กำลังยืม
 * - แสดงเฉพาะรายการ status === "borrowed" และยังไม่เคยต่อเวลา (renewCount < 1)
 * - ปิดปุ่มอัตโนมัติเมื่อต่อครบสิทธิ์หรือเกินกำหนด และแสดงป้าย "ต่อเวลาแล้ว 1 ครั้ง"
 */
export function RenewBorrowControl({
  recordId,
  bookTitle,
  dueDateIso,
  dueDateLabel,
  renewDays,
  renewCount,
  status,
}: RenewBorrowControlProps) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [renewed, setRenewed] = useState(renewCount > 0);
  const [newDueLabel, setNewDueLabel] = useState<string | null>(null);

  const isRenewed = renewed || renewCount > 0;
  const canRenew = status === "borrowed" && !isRenewed && Boolean(dueDateIso);
  const previewLabel = previewNewDueDate(dueDateIso, renewDays);

  async function handleConfirm() {
    if (loading) return;
    setLoading(true);
    const result = await sendJson<RenewResponse>(`/api/student/borrows/${recordId}/renew`, "POST");
    setLoading(false);
    setOpen(false);

    if (!result.ok) {
      toast.error(result.error);
      // กรณีสถานะเปลี่ยน (เช่น เกินกำหนดหรือถูกต่อไปแล้ว) ให้รีเฟรชข้อมูลล่าสุดจากเซิร์ฟเวอร์
      if (result.status === 409 || result.status === 404) router.refresh();
      return;
    }

    toast.success(result.data.message);
    setRenewed(true);
    setNewDueLabel(result.data.record.dueDateLabel);
    router.refresh();
  }

  if (!canRenew && !isRenewed) return null;

  const shownDueLabel = newDueLabel ?? dueDateLabel;

  return (
    <>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {canRenew ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="btn-secondary btn-sm border-primary/30 text-primary hover:bg-primary-soft"
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            ต่อเวลา (+{renewDays} วัน)
          </button>
        ) : null}

        {isRenewed ? (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent-soft px-2.5 py-1 text-[11px] font-semibold leading-none text-ink">
              <CircleCheck className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
              ต่อเวลาแล้ว 1 ครั้ง
            </span>
            <span className="text-[11px] text-ink-muted">
              กำหนดคืนใหม่ <span className="font-semibold tabular-nums text-ink">{shownDueLabel}</span>
            </span>
          </>
        ) : null}
      </div>

      <ConfirmDialog
        open={open}
        title="ยืนยันการขอต่อเวลาการยืม"
        variant="primary"
        confirmLabel={`ยืนยันต่อเวลา +${renewDays} วัน`}
        cancelLabel="ยกเลิก"
        loading={loading}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!loading) setOpen(false);
        }}
        description={
          <div className="space-y-2.5">
            <p>
              ต้องการต่อเวลาการยืมหนังสือ “<span className="font-semibold text-ink">{bookTitle}</span>” เพิ่ม{" "}
              <span className="font-semibold text-ink">{renewDays} วัน</span> ใช่หรือไม่?
            </p>
            <div className="space-y-1.5 rounded-xl border border-line/70 bg-canvas px-3.5 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span>กำหนดคืนเดิม</span>
                <span className="font-semibold tabular-nums text-ink">{dueDateLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>กำหนดคืนใหม่</span>
                <span className="font-semibold tabular-nums text-primary">+{renewDays} วัน · {previewLabel}</span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              ต่อเวลาได้สูงสุด 1 ครั้งต่อรายการ และต้องดำเนินการก่อนถึงวันครบกำหนดคืน
            </p>
          </div>
        }
      />
    </>
  );
}
