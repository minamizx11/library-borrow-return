"use client";

import { Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/Modal";
import { COLLEGE_NAME, FINE_PER_DAY, LIBRARY_NAME } from "@/lib/constants";
import { formatNumber, formatThaiDate, formatThaiDateTime } from "@/lib/date";
import type { BorrowRecordDTO } from "@/lib/serializers";

function ReceiptDocument({ record }: { record: BorrowRecordDTO }) {
  const handlerName = record.fineHandlerName ?? record.approverName ?? "ผู้ดูแลระบบ";
  const isPaid = record.fineStatus === "paid";
  const paidAt = record.finePaidAt ?? record.returnedAt;
  const overdueDays = record.overdueDays > 0 ? record.overdueDays : Math.max(0, Math.round(record.fineAmount / FINE_PER_DAY));

  return (
    <div
      className="mx-auto w-full max-w-[190mm] bg-white p-5 text-[13px] leading-relaxed sm:p-7"
      style={{ color: "#1F1719", backgroundColor: "#FFFFFF" }}
    >
      {/* หัวเอกสาร */}
      <header className="border-b-2 border-[#7C192E] pb-3 text-center">
        <p className="font-display text-lg font-bold leading-snug sm:text-xl" style={{ color: "#7C192E" }}>
          {LIBRARY_NAME}
        </p>
        <p className="mt-0.5 text-xs">{COLLEGE_NAME} · อำเภอกันตัง จังหวัดตรัง</p>
        <h2 className="mt-2.5 font-display text-lg font-bold tracking-tight sm:text-xl">
          ใบเสร็จรับเงินค่าปรับ
        </h2>
        <p className="mt-0.5 text-xs" style={{ color: "#5B3B23" }}>
          ค่าปรับคืนหนังสือเกินกำหนด
        </p>
      </header>

      {/* เลขที่ใบเสร็จ + วันที่ + สถานะ */}
      <div className="mt-3.5 flex flex-col gap-1.5 text-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="tabular-nums">
          เลขที่ใบเสร็จ{" "}
          <span className="font-mono text-[13px] font-bold tracking-wide" style={{ color: "#7C192E" }}>
            {record.receiptNo ?? "—"}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular-nums">วันที่ชำระ {paidAt ? formatThaiDateTime(paidAt) : "—"}</span>
          <span
            className="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            style={
              isPaid
                ? { backgroundColor: "#EEF3F0", borderColor: "#77897F", color: "#3F5249" }
                : { backgroundColor: "#FEF3C7", borderColor: "#F59E0B", color: "#92400E" }
            }
          >
            {isPaid ? "ชำระแล้ว" : "รอชำระเงิน"}
          </span>
        </div>
      </div>

      {/* ข้อมูลผู้ชำระและรายการหนังสือ */}
      <table className="mt-3.5 w-full border-collapse text-[13px]">
        <tbody>
          <tr>
            <th className="w-36 border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ชื่อ–นามสกุลผู้ชำระ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.student.fullName}</td>
            <th className="w-28 border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              รหัสนักศึกษา
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 tabular-nums">{record.student.studentId ?? "—"}</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              แผนกวิชา
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.student.department ?? "—"}</td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ระดับชั้น
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.student.level ?? "—"}</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ชื่อหนังสือ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5" colSpan={3}>
              <span className="font-semibold">“{record.book.title}”</span>
              <span className="mt-0.5 block text-xs text-[#5B3B23]">
                รหัสหนังสือ <span className="font-mono tabular-nums">{record.book.bookCode}</span>
                {record.book.category ? ` · ${record.book.category}` : ""}
              </span>
            </td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              วันที่ยืม / กำหนดคืน
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 tabular-nums">
              {record.borrowDate ? formatThaiDate(record.borrowDate, "long") : "—"} /{" "}
              {record.dueDate ? formatThaiDate(record.dueDate, "long") : "—"}
            </td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              วันที่คืนจริง
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 tabular-nums">
              {record.returnedAt ? formatThaiDate(record.returnedAt, "long") : "—"}
            </td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              จำนวนวันเกินกำหนด
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 font-semibold tabular-nums" style={{ color: "#7C192E" }}>
              {formatNumber(overdueDays)} วัน
            </td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              อัตราค่าปรับ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 tabular-nums">{formatNumber(FINE_PER_DAY)} บาท/วัน/เล่ม</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ผู้ดูแลระบบผู้รับชำระ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 font-medium" colSpan={3}>
              {handlerName}
            </td>
          </tr>
        </tbody>
      </table>

      {/* ตารางยอดค่าปรับ */}
      <table className="mt-4 w-full border-collapse text-[13px]">
        <thead>
          <tr style={{ backgroundColor: "#7C192E", color: "#FFFFFF" }}>
            <th className="border border-[#7C192E] px-3 py-2 text-left font-semibold">รายการ</th>
            <th className="w-24 border border-[#7C192E] px-3 py-2 text-right font-semibold tabular-nums">จำนวนวัน</th>
            <th className="w-32 border border-[#7C192E] px-3 py-2 text-right font-semibold tabular-nums">อัตรา/วัน</th>
            <th className="w-32 border border-[#7C192E] px-3 py-2 text-right font-semibold tabular-nums">จำนวนเงิน (บาท)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-[#D9CFD2] px-3 py-2">
              ค่าปรับคืนหนังสือเกินกำหนด “{record.book.title}”
            </td>
            <td className="border border-[#D9CFD2] px-3 py-2 text-right tabular-nums">{formatNumber(overdueDays)}</td>
            <td className="border border-[#D9CFD2] px-3 py-2 text-right tabular-nums">{formatNumber(FINE_PER_DAY)} บาท</td>
            <td className="border border-[#D9CFD2] px-3 py-2 text-right font-semibold tabular-nums">
              {formatNumber(record.fineAmount)}
            </td>
          </tr>
          <tr style={{ backgroundColor: "#FAF3E3" }}>
            <td className="border border-[#D9CFD2] px-3 py-2.5 text-right font-bold" colSpan={3}>
              รวมยอดค่าปรับทั้งสิ้น
            </td>
            <td
              className="border border-[#D9CFD2] px-3 py-2.5 text-right font-display text-base font-bold tabular-nums"
              style={{ color: "#7C192E" }}
            >
              {formatNumber(record.fineAmount)} บาท
            </td>
          </tr>
        </tbody>
      </table>

      <p className="mt-3 text-xs leading-relaxed" style={{ color: "#5B3B23" }}>
        หมายเหตุ:{" "}
        {record.fineNote?.trim()
          ? record.fineNote.trim()
          : "เอกสารฉบับนี้เป็นหลักฐานการรับชำระค่าปรับคืนหนังสือเกินกำหนดตามระเบียบห้องสมุด โปรดเก็บไว้เพื่อตรวจสอบ"}
      </p>

      {/* ลายมือชื่อ */}
      <div className="mt-10 grid grid-cols-2 gap-8 text-center text-xs">
        <div>
          <p>ลงชื่อ ........................................................</p>
          <p className="mt-1 font-medium">ผู้ชำระเงิน</p>
          <p className="mt-0.5 text-[11px]">{record.student.fullName}</p>
        </div>
        <div>
          <p>ลงชื่อ ........................................................</p>
          <p className="mt-1 font-medium">ผู้รับเงิน / ผู้ดูแลระบบ</p>
          <p className="mt-0.5 text-[11px]">{handlerName}</p>
        </div>
      </div>

      <p className="mt-6 border-t border-[#E8E1E3] pt-2 text-center text-[10px]" style={{ color: "#8E7E76" }}>
        พิมพ์เอกสารเมื่อ {formatThaiDateTime(new Date())} · ระบบยืม–คืนหนังสือห้องสมุด {LIBRARY_NAME}
      </p>
    </div>
  );
}

export function FineReceiptModal({
  open,
  record,
  onClose,
}: {
  open: boolean;
  record: BorrowRecordDTO | null;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!record) return null;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="ใบเสร็จรับเงินค่าปรับ"
        description="ตรวจสอบรายละเอียดก่อนพิมพ์ — ระบบจะพิมพ์เฉพาะใบเสร็จนี้บนกระดาษ A4 (ซ่อนเมนูและหน้าจออื่นอัตโนมัติ)"
        size="xl"
      >
        <div className="overflow-x-auto rounded-xl border border-line bg-white p-3 shadow-soft sm:p-5">
          <ReceiptDocument record={record} />
        </div>
        <div className="mt-4 flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-outline">
            <X className="h-4 w-4" aria-hidden="true" />
            ปิดหน้าต่าง
          </button>
          <button type="button" className="btn-primary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            พิมพ์ใบเสร็จ
          </button>
        </div>
      </Modal>

      {mounted
        ? createPortal(
            <div id="fine-receipt-print" className="print-only-card">
              <ReceiptDocument record={record} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
