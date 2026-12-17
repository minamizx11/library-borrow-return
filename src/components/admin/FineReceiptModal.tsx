"use client";

import { Printer } from "lucide-react";
import { Modal } from "@/components/Modal";
import { formatThaiDateTime } from "@/lib/date";
import type { BorrowRecordDTO } from "@/lib/serializers";

export function FineReceiptModal({
  open,
  record,
  onClose,
}: {
  open: boolean;
  record: BorrowRecordDTO | null;
  onClose: () => void;
}) {
  if (!record) return null;
  return (
    <Modal open={open} onClose={onClose} title="ใบเสร็จรับเงินค่าปรับ" description="เอกสารสำหรับพิมพ์และเก็บหลักฐาน">
      <div id="fine-receipt-print" className="mx-auto max-w-[720px] bg-white p-6 text-ink">
        <div className="border-b-2 border-primary pb-4 text-center">
          <p className="text-sm font-bold text-primary">ห้องสมุดวิทยาลัยการอาชีพกันตัง</p>
          <p className="mt-1 text-xl font-bold">ใบเสร็จรับเงินค่าปรับ</p>
          <p className="mt-1 tabular-nums text-sm text-ink-muted">เลขที่ {record.receiptNo ?? "-"}</p>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-ink-muted">ผู้ชำระ</dt><dd className="mt-1 font-semibold">{record.student.fullName}</dd></div>
          <div><dt className="text-ink-muted">รหัสนักศึกษา</dt><dd className="mt-1 tabular-nums font-semibold">{record.student.studentId ?? "-"}</dd></div>
          <div className="col-span-2"><dt className="text-ink-muted">รายการหนังสือ</dt><dd className="mt-1 font-semibold">{record.book.title} ({record.book.bookCode})</dd></div>
          <div><dt className="text-ink-muted">จำนวนค่าปรับ</dt><dd className="mt-1 tabular-nums text-lg font-bold text-primary">{record.fineAmount} บาท</dd></div>
          <div><dt className="text-ink-muted">วันที่ชำระ</dt><dd className="mt-1 tabular-nums font-semibold">{record.finePaidAt ? formatThaiDateTime(record.finePaidAt) : "-"}</dd></div>
        </dl>
        <div className="mt-8 flex justify-between border-t border-line pt-5 text-sm">
          <p>ผู้รับเงิน<br /><span className="mt-6 block">ลงชื่อ ........................................</span></p>
          <p>ผู้ชำระเงิน<br /><span className="mt-6 block">ลงชื่อ ........................................</span></p>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <button type="button" className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />พิมพ์ใบเสร็จ</button>
      </div>
    </Modal>
  );
}
