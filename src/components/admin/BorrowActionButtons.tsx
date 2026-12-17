"use client";

import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { sendJson } from "@/lib/http";

export type BorrowActionRecord = {
  id: number;
  status: string;
  bookTitle: string;
  studentName: string;
  studentId: string;
  dueDateLabel: string;
  daysLate: number;
  estimatedFine: number;
  fineAmount: number;
  returnedLateDays: number;
};

type DialogType = "approve" | "reject" | "return" | null;

/**
 * ปุ่มดำเนินการในแถวรายการยืม–คืน:
 * - รออนุมัติ -> อนุมัติ (สีเขียว) / ปฏิเสธ (สีแดงอ่อน)
 * - กำลังยืมหรือเกินกำหนด -> รับคืนหนังสือ (สีเลือดหมู)
 * ทุกการกระทำที่เปลี่ยนสถานะสำคัญต้องยืนยันใน Confirmation Dialog ก่อน
 */
export function BorrowActionButtons({ record }: { record: BorrowActionRecord }) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<DialogType>(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");

  function openDialog(type: Exclude<DialogType, null>) {
    if (type === "reject") setNote("");
    setDialog(type);
  }

  function closeDialog() {
    if (loading) return;
    setDialog(null);
  }

  async function handleConfirm() {
    if (!dialog || loading) return;
    setLoading(true);

    const result = await sendJson<{ message: string }>(`/api/admin/borrows/${record.id}`, "PATCH", {
      action: dialog,
      ...(dialog === "reject" ? { note: note.trim() || undefined } : {}),
    });

    setLoading(false);

    if (!result.ok) {
      toast.error(result.error);
      if (result.status === 404 || result.status === 409) {
        setDialog(null);
        router.refresh();
      }
      return;
    }

    toast.success(result.data.message);
    setDialog(null);
    router.refresh();
  }

  const dialogTitle =
    dialog === "approve"
      ? "ยืนยันการอนุมัติคำขอยืม"
      : dialog === "reject"
        ? "ยืนยันการปฏิเสธคำขอ"
        : "ยืนยันการรับคืนหนังสือ";

  return (
    <>
      {record.status === "pending" ? (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => openDialog("approve")} className="btn-success btn-sm">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            อนุมัติ
          </button>
          <button type="button" onClick={() => openDialog("reject")} className="btn-danger btn-sm">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            ปฏิเสธ
          </button>
        </div>
      ) : record.status === "borrowed" || record.status === "overdue" ? (
        <button type="button" onClick={() => openDialog("return")} className="btn-primary btn-sm whitespace-nowrap">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          รับคืนหนังสือ
        </button>
      ) : (
        <span className="text-xs text-ink-faint">ดำเนินการแล้ว</span>
      )}

      <ConfirmDialog
        open={dialog !== null}
        title={dialogTitle}
        onClose={closeDialog}
        onConfirm={handleConfirm}
        loading={loading}
        tone={dialog === "reject" ? "danger" : dialog === "approve" ? "success" : "primary"}
        confirmLabel={
          dialog === "approve"
            ? "ยืนยันการอนุมัติ"
            : dialog === "reject"
              ? "ยืนยันการปฏิเสธ"
              : record.daysLate > 0
                ? `ยืนยันรับคืน (ค่าปรับ ${record.estimatedFine} บาท)`
                : "ยืนยันการรับคืน"
        }
        cancelLabel="ยกเลิก"
      >
        {dialog === "approve" ? (
          <div className="space-y-2">
            <p>
              อนุมัติคำขอยืมหนังสือ <span className="font-semibold">“{record.bookTitle}”</span> ให้{" "}
              <span className="font-semibold">{record.studentName}</span> ({record.studentId}) ใช่หรือไม่
            </p>
            <ul className="list-disc space-y-1 pl-4 text-xs">
              <li>ระบบจะตัดจำนวนหนังสือคงเหลือ 1 เล่มทันที</li>
              <li>กำหนดวันครบกำหนดคืนภายใน 7 วันนับจากวันที่อนุมัติ</li>
            </ul>
          </div>
        ) : null}

        {dialog === "reject" ? (
          <div className="space-y-3">
            <p>
              ปฏิเสธคำขอยืมหนังสือ <span className="font-semibold">“{record.bookTitle}”</span> ของ{" "}
              <span className="font-semibold">{record.studentName}</span> ({record.studentId}) ใช่หรือไม่
              ระบบจะไม่ตัดจำนวนหนังสือคงเหลือ
            </p>
            <div>
              <label htmlFor={`reject-note-${record.id}`} className="mb-1.5 block text-xs font-medium text-ink">
                เหตุผลการไม่อนุมัติ (ไม่บังคับ)
              </label>
              <textarea
                id={`reject-note-${record.id}`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={300}
                rows={2}
                placeholder="เช่น หนังสือมีผู้ยืมต่อเนื่อง กรุณาส่งคำขอใหม่อีกครั้ง"
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10"
              />
              <p className="mt-1 text-right text-[11px] text-ink-muted">{note.length}/300 ตัวอักษร</p>
            </div>
          </div>
        ) : null}

        {dialog === "return" ? (
          <div className="space-y-2">
            <p>
              รับคืนหนังสือ <span className="font-semibold">“{record.bookTitle}”</span> จาก{" "}
              <span className="font-semibold">{record.studentName}</span> ({record.studentId}) ใช่หรือไม่
            </p>
            <p className="text-xs">
              กำหนดคืน: <span className="font-medium">{record.dueDateLabel}</span>
            </p>
            {record.daysLate > 0 ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-red-800">
                <p className="font-semibold">
                  เกินกำหนด {record.daysLate} วัน · ค่าปรับที่ต้องชำระ {record.estimatedFine.toLocaleString("th-TH")} บาท
                </p>
                <p className="mt-1 text-[11px] opacity-80">คำนวณอัตโนมัติ 5 บาทต่อวัน จากวันครบกำหนดถึงวันที่รับคืน</p>
              </div>
            ) : (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
                คืนตรงกำหนด · ไม่มีค่าปรับ
              </p>
            )}
            <p className="text-xs">เมื่อยืนยัน ระบบจะบันทึกวันที่รับคืนและเพิ่มจำนวนหนังสือคงเหลือกลับคืน 1 เล่ม</p>
          </div>
        ) : null}
      </ConfirmDialog>

      {loading ? (
        <span className="sr-only" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          กำลังดำเนินการ
        </span>
      ) : null}
    </>
  );
}
