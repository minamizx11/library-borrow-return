"use client";

import { Check, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/Toast";
import { LOAN_DAYS } from "@/lib/constants";
import { formatThaiDateTime } from "@/lib/date";
import type { BorrowRecordDTO } from "@/lib/serializers";

type DialogState = { type: "approve" | "reject"; record: BorrowRecordDTO } | null;

/**
 * รายการ "คำขอรออนุมัติ" บนแดชบอร์ด พร้อมปุ่มอนุมัติ/ปฏิเสธด่วน
 * - ยืนยันผ่าน Confirmation Dialog ทุกครั้ง
 * - เรียก API เดิม (/api/admin/borrows/[id]/approve|reject) ซึ่งตัดสต็อกใน Transaction ให้อัตโนมัติ
 * - แสดง Toast และรีเฟรชข้อมูลแดชบอร์ดทันทีหลังดำเนินการ
 */
export function DashboardPendingList({ items }: { items: BorrowRecordDTO[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [leavingIds, setLeavingIds] = useState<number[]>([]);
  const [hiddenIds, setHiddenIds] = useState<number[]>([]);

  function openDialog(type: "approve" | "reject", record: BorrowRecordDTO) {
    if (busy) return;
    setRejectNote("");
    setDialog({ type, record });
  }

  function closeDialog() {
    if (busy) return;
    setDialog(null);
  }

  async function runAction() {
    if (!dialog || busy) return;
    const { type, record } = dialog;
    setBusy(true);
    try {
      let response: Response;
      if (type === "approve") {
        response = await fetch(`/api/admin/borrows/${record.id}/approve`, { method: "POST" });
      } else {
        response = await fetch(`/api/admin/borrows/${record.id}/reject`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: rejectNote }),
        });
      }
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast(data.error ?? "ดำเนินการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
        setDialog(null);
        router.refresh();
        return;
      }
      toast(data.message ?? "ดำเนินการเรียบร้อยแล้ว", "success");
      setDialog(null);
      // แสดงแอนิเมชันแถวค่อย ๆ เลื่อนหายก่อนรีเฟรชข้อมูลจริง
      const id = record.id;
      setLeavingIds((prev) => [...prev, id]);
      window.setTimeout(() => {
        setHiddenIds((prev) => [...prev, id]);
        router.refresh();
      }, 280);
    } catch {
      toast("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    } finally {
      setBusy(false);
    }
  }

  const visibleItems = items.filter((item) => !hiddenIds.includes(item.id));
  const isApprove = dialog?.type === "approve";

  return (
    <>
      <ul className="flex-1 divide-y divide-line/70">
        {visibleItems.map((item) => {
          const leaving = leavingIds.includes(item.id);
          return (
            <li
              key={item.id}
              className={`px-5 py-3.5 transition-all duration-300 ease-out motion-reduce:transition-none ${
                leaving ? "pointer-events-none translate-x-4 opacity-0" : "translate-x-0 opacity-100"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-sm font-semibold leading-snug text-ink">{item.student.fullName}</p>
                <StatusBadge status="pending" className="shrink-0" />
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                ขอยืมหนังสือ “{item.book.title}”
              </p>
              <p className="mt-1 text-[11px] tabular-nums text-ink-faint">
                รหัส {item.student.studentId ?? "-"} · ยื่นคำขอ {formatThaiDateTime(item.createdAt)}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openDialog("approve", item)}
                  disabled={busy || leaving}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  อนุมัติ
                </button>
                <button
                  type="button"
                  onClick={() => openDialog("reject", item)}
                  disabled={busy || leaving}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-status-red px-3 py-1.5 text-xs font-semibold text-status-redText transition hover:bg-red-200 focus-visible:ring-2 focus-visible:ring-red-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  ปฏิเสธ
                </button>
                <span className="ml-auto inline-flex items-center gap-1 text-[11px] tabular-nums text-ink-faint">
                  คงเหลือ <span className="font-semibold text-ink">{item.book.availableQty}</span> / {item.book.totalQty} เล่ม
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={dialog !== null}
        title={isApprove ? "อนุมัติคำขอยืมหนังสือ?" : "ปฏิเสธคำขอยืม?"}
        confirmLabel={isApprove ? "อนุมัติการยืม" : "ปฏิเสธคำขอ"}
        variant={isApprove ? "success" : "danger"}
        loading={busy}
        onConfirm={runAction}
        onCancel={closeDialog}
        description={
          dialog ? (
            isApprove ? (
              <>
                <p>
                  ต้องการอนุมัติคำขอยืมของ{" "}
                  <span className="font-semibold text-ink">{dialog.record.student.fullName}</span> (
                  <span className="tabular-nums">{dialog.record.student.studentId}</span>) สำหรับหนังสือ{" "}
                  <span className="font-semibold text-ink">“{dialog.record.book.title}”</span> ใช่หรือไม่
                </p>
                <ul className="mt-2.5 space-y-1 rounded-lg bg-canvas px-3.5 py-2.5 text-xs leading-relaxed">
                  <li>• ระบบจะตัดจำนวนหนังสือคงเหลือลง 1 เล่มทันที</li>
                  <li>• กำหนดวันครบกำหนดคืนภายใน {LOAN_DAYS} วันนับจากวันที่อนุมัติ</li>
                </ul>
              </>
            ) : (
              <>
                <p>
                  ต้องการปฏิเสธคำขอยืมของ{" "}
                  <span className="font-semibold text-ink">{dialog.record.student.fullName}</span> สำหรับหนังสือ{" "}
                  <span className="font-semibold text-ink">“{dialog.record.book.title}”</span> ใช่หรือไม่
                </p>
                <label htmlFor="dashboard-reject-note" className="mt-3 block text-xs font-medium text-ink">
                  เหตุผลประกอบ (ไม่บังคับ)
                </label>
                <textarea
                  id="dashboard-reject-note"
                  rows={2}
                  maxLength={300}
                  value={rejectNote}
                  onChange={(event) => setRejectNote(event.target.value)}
                  placeholder="เช่น หนังสือถูกจองโดยรายวิชาอื่น"
                  className="field-input mt-1 resize-none text-sm"
                />
              </>
            )
          ) : null
        }
      />

    </>
  );
}
