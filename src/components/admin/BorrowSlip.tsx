"use client";

import { Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { COLLEGE_NAME, FINE_PER_DAY, LIBRARY_NAME, STATUS_META } from "@/lib/constants";
import { formatNumber, formatThaiDate, formatThaiDateTime } from "@/lib/date";
import type { BorrowRecordDTO } from "@/lib/serializers";

/**
 * ใบยืมหนังสือ / ใบเสร็จรับเงินค่าปรับ — แสดงตัวอย่างใน Modal และพิมพ์ผ่านเบราว์เซอร์
 * พื้นที่พิมพ์ถูก portal ไปที่ body (#borrow-print-root) และใช้ CSS @media print ของ globals.css
 * เพื่อพิมพ์เฉพาะเอกสารนี้อย่างสะอาด (ซ่อนทั้งหน้าเว็บและแถบเมนู)
 */
export function BorrowSlip({
  record,
  onClose,
}: {
  record: BorrowRecordDTO | null;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!record) return;
    const handleAfterPrint = () => document.body.classList.remove("printing-slip");
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("afterprint", handleAfterPrint);
      document.body.classList.remove("printing-slip");
    };
  }, [record]);

  if (!record) return null;

  const isReturned = record.status === "returned";
  const hasFine = isReturned ? record.fineAmount > 0 : record.status === "overdue" && record.estimatedFine > 0;
  const fineValue = isReturned ? record.fineAmount : record.status === "overdue" ? record.estimatedFine : 0;
  const statusLabel = STATUS_META[record.status]?.label ?? record.status;
  const docNo = `BR-${String(record.id).padStart(6, "0")}`;

  function handlePrint() {
    try {
      document.body.classList.add("printing-slip");
      window.setTimeout(() => {
        window.print();
        // เผื่อเบราว์เซอร์บางตัวไม่ยิง afterprint
        window.setTimeout(() => document.body.classList.remove("printing-slip"), 800);
      }, 60);
    } catch {
      document.body.classList.remove("printing-slip");
      toast("ไม่สามารถเปิดหน้าต่างพิมพ์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    }
  }

  const docTitle = isReturned ? "ใบเสร็จรับเงินค่าปรับ / หลักฐานการรับคืนหนังสือ" : "ใบยืมหนังสือ";

  const slipContent = (
    <div className="mx-auto max-w-[190mm] bg-white p-2 text-[13px] leading-relaxed text-[#1F1719]">
      <header className="border-b-2 border-[#7B112C] pb-2.5 text-center">
        <p className="font-display text-lg font-bold text-[#7B112C]">{LIBRARY_NAME}</p>
        <p className="text-xs">{COLLEGE_NAME} · อำเภอกันตัง จังหวัดตรัง</p>
        <h2 className="mt-2 font-display text-base font-bold">{docTitle}</h2>
        <p className="mt-0.5 text-xs">
          เลขที่เอกสาร {docNo} · พิมพ์วันที่ {formatThaiDateTime(new Date())}
        </p>
      </header>

      <table className="mt-3 w-full border-collapse text-[13px]">
        <tbody>
          <tr>
            <th className="w-40 border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ชื่อ–นามสกุลนักศึกษา
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.student.fullName}</td>
            <th className="w-28 border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              รหัสนักศึกษา
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 tabular-nums">{record.student.studentId ?? "-"}</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              แผนกวิชา
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.student.department ?? "-"}</td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ระดับชั้น
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.student.level ?? "-"}</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ชื่อหนังสือ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5" colSpan={3}>
              “{record.book.title}” · {record.book.author}
            </td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              รหัสหนังสือ / หมวดหมู่
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 tabular-nums">
              {record.book.bookCode} · {record.book.category}
            </td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              สถานะรายการ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 font-semibold">{statusLabel}</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              วันที่ยื่นคำขอ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{formatThaiDateTime(record.createdAt)}</td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              วันที่ยืม / กำหนดคืน
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">
              {record.borrowDate ? formatThaiDate(record.borrowDate, "long") : "-"} /{" "}
              {record.dueDate ? formatThaiDate(record.dueDate, "long") : "-"}
            </td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              วันที่รับคืน
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">
              {record.returnedAt ? formatThaiDate(record.returnedAt, "long") : "ยังไม่คืน"}
            </td>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              ผู้ดำเนินการ
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5">{record.approverName ?? "-"}</td>
          </tr>
          <tr>
            <th className="border border-[#D9CFD2] bg-[#FAF8F9] px-3 py-1.5 text-left align-top font-semibold">
              {isReturned ? "ค่าปรับที่ชำระ" : record.status === "overdue" ? "ค่าปรับประมาณการ (ยังไม่ชำระ)" : "ค่าปรับ"}
            </th>
            <td className="border border-[#D9CFD2] px-3 py-1.5 font-semibold" colSpan={3}>
              {hasFine ? (
                <>
                  {formatNumber(fineValue)} บาท
                  {record.overdueDays > 0 ? ` (เกินกำหนด ${record.overdueDays} วัน × ${FINE_PER_DAY} บาท/วัน)` : ""}
                  {isReturned ? " — ชำระเงินเรียบร้อยแล้ว" : ""}
                </>
              ) : isReturned ? (
                "ไม่มีค่าปรับ (คืนตรงตามกำหนด)"
              ) : (
                "—"
              )}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="mt-3 space-y-0.5 text-[12px]">
        <p>หมายเหตุ: {record.note || "-"}</p>
        <p>กำหนดคืนภายใน 7 วันนับจากวันอนุมัติยืม · ค่าปรับคืนช้า {FINE_PER_DAY} บาท/เล่ม/วัน</p>
      </div>

      <div className="mt-10 flex items-start justify-between gap-10 text-center text-[12px]">
        <div className="flex-1">
          <p>ลงชื่อ ................................................</p>
          <p className="mt-1">นักศึกษา / ผู้ยืมหนังสือ</p>
        </div>
        <div className="flex-1">
          <p>ลงชื่อ ................................................</p>
          <p className="mt-1">เจ้าหน้าที่ห้องสมุด / ผู้ดูแลระบบ</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open
        title={docTitle}
        description={`ตัวอย่างเอกสารสำหรับรายการ ${docNo} — กด “พิมพ์เอกสาร” เพื่อพิมพ์เฉพาะใบนี้ (กระดาษ A4)`}
        onClose={onClose}
        size="xl"
      >
        <div className="mb-4">
          <div className="overflow-x-auto rounded-xl border border-line bg-white p-3 shadow-soft sm:p-5">
            {slipContent}
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-outline">
            <X className="h-4 w-4" aria-hidden="true" />
            ปิดหน้าต่าง
          </button>
          <button type="button" onClick={handlePrint} className="btn-primary">
            <Printer className="h-4 w-4" aria-hidden="true" />
            พิมพ์เอกสาร
          </button>
        </div>
      </Modal>

      {mounted
        ? createPortal(
            <div id="borrow-print-root" aria-hidden="true">
              {slipContent}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
