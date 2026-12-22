"use client";

import clsx from "clsx";
import {
  BookPlus,
  Check,
  CircleAlert,
  ClipboardList,
  Loader2,
  Printer,
  ScanBarcode,
  Search,
  Undo2,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { BarcodeQuickModal } from "@/components/admin/BarcodeQuickModal";
import { BorrowSlip } from "@/components/admin/BorrowSlip";
import { FineReceiptModal } from "@/components/admin/FineReceiptModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/Toast";
import {
  BORROW_TABS,
  FINE_PER_DAY,
  LOAN_DAYS,
  MAX_ACTIVE_BORROWS,
  type BorrowStatus,
} from "@/lib/constants";
import { formatNumber, formatThaiDate, formatThaiDateTime } from "@/lib/date";
import { digitsOnly } from "@/lib/mask";
import type { BookDTO, BorrowRecordDTO, StudentDTO } from "@/lib/serializers";

type TabKey = "all" | BorrowStatus;
type DialogType = "approve" | "reject" | "return";
type DialogState = { type: DialogType; record: BorrowRecordDTO } | null;

type BorrowsManagerProps = {
  records: BorrowRecordDTO[];
  students: StudentDTO[];
  books: BookDTO[];
  initialTab: TabKey;
  initialScan?: boolean;
  currentAdminName?: string;
};

const DIALOG_CONFIG: Record<
  DialogType,
  { title: string; confirmLabel: string; variant: "primary" | "danger" | "success" }
> = {
  approve: { title: "อนุมัติคำขอยืมหนังสือ?", confirmLabel: "อนุมัติการยืม", variant: "success" },
  reject: { title: "ปฏิเสธคำขอยืม?", confirmLabel: "ปฏิเสธคำขอ", variant: "danger" },
  return: { title: "ยืนยันการรับคืนหนังสือ?", confirmLabel: "รับคืนหนังสือ", variant: "primary" },
};

/** หน้าจอจัดการยืม–คืนสำหรับผู้ดูแลระบบ (อนุมัติ / ปฏิเสธ / รับคืน / บันทึกยืมหน้าร้าน) */
export function BorrowsManager({
  records,
  students,
  books,
  initialTab,
  initialScan = false,
  currentAdminName = "ผู้ดูแลระบบ",
}: BorrowsManagerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [slipRecord, setSlipRecord] = useState<BorrowRecordDTO | null>(null);
  const [fineReceiptRecord, setFineReceiptRecord] = useState<BorrowRecordDTO | null>(null);
  const [fineBusy, setFineBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(initialScan);

  const [onsiteOpen, setOnsiteOpen] = useState(false);
  const [onsiteStudentId, setOnsiteStudentId] = useState("");
  const [onsiteBookId, setOnsiteBookId] = useState("");
  const [onsiteNote, setOnsiteNote] = useState("");
  const [onsiteError, setOnsiteError] = useState<string | null>(null);
  const [onsiteBusy, setOnsiteBusy] = useState(false);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: records.length };
    for (const record of records) {
      result[record.status] = (result[record.status] ?? 0) + 1;
    }
    return result;
  }, [records]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return records.filter((record) => {
      if (tab !== "all" && record.status !== tab) return false;
      if (!keyword) return true;
      return [
        record.student.fullName,
        record.student.studentId ?? "",
        record.student.department ?? "",
        record.book.title,
        record.book.bookCode,
        record.note ?? "",
      ].some((value) => value.toLowerCase().includes(keyword));
    });
  }, [records, tab, query]);

  const matchedStudent = useMemo(
    () => students.find((student) => student.studentId === onsiteStudentId) ?? null,
    [students, onsiteStudentId]
  );
  const availableBooks = useMemo(() => books.filter((book) => book.availableQty > 0), [books]);
  const selectedBook = useMemo(
    () => books.find((book) => String(book.id) === onsiteBookId) ?? null,
    [books, onsiteBookId]
  );

  function openDialog(type: DialogType, record: BorrowRecordDTO) {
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
      } else if (type === "reject") {
        response = await fetch(`/api/admin/borrows/${record.id}/reject`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: rejectNote }),
        });
      } else {
        response = await fetch(`/api/admin/borrows/${record.id}/return`, { method: "POST" });
      }
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast(data.error ?? "ดำเนินการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
        router.refresh();
        return;
      }
      toast(data.message ?? "ดำเนินการเรียบร้อยแล้ว", "success");
      setDialog(null);
      router.refresh();
    } catch {
      toast("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    } finally {
      setBusy(false);
    }
  }

  function openOnsiteModal() {
    setOnsiteStudentId("");
    setOnsiteBookId("");
    setOnsiteNote("");
    setOnsiteError(null);
    setOnsiteOpen(true);
  }

  function closeOnsiteModal() {
    if (onsiteBusy) return;
    setOnsiteOpen(false);
  }

  async function handleOnsiteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onsiteBusy) return;
    setOnsiteError(null);

    if (!/^\d{10}$/.test(onsiteStudentId)) {
      setOnsiteError("กรุณากรอกรหัสนักศึกษาให้ครบ 10 หลัก (ตัวเลขเท่านั้น)");
      return;
    }
    if (!matchedStudent) {
      setOnsiteError("ไม่พบนักศึกษาตามรหัสนักศึกษาที่ระบุ กรุณาตรวจสอบอีกครั้ง");
      return;
    }
    if (!matchedStudent.isActive) {
      setOnsiteError("บัญชีนักศึกษารายนี้ถูกระงับการใช้งาน ไม่สามารถบันทึกการยืมได้");
      return;
    }
    if (!onsiteBookId) {
      setOnsiteError("กรุณาเลือกหนังสือที่ต้องการบันทึกการยืม");
      return;
    }

    setOnsiteBusy(true);
    try {
      const response = await fetch("/api/admin/borrows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: onsiteStudentId,
          bookId: Number(onsiteBookId),
          note: onsiteNote,
        }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setOnsiteError(data.error ?? "บันทึกการยืมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      toast(data.message ?? "บันทึกการยืมหน้าร้านเรียบร้อยแล้ว", "success");
      setOnsiteOpen(false);
      router.refresh();
    } catch {
      setOnsiteError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setOnsiteBusy(false);
    }
  }

  function renderFine(record: BorrowRecordDTO, compact = false) {
    if (record.status === "returned") {
      if (record.fineAmount > 0) {
        return (
          <div className="space-y-1">
            <span className="font-semibold tabular-nums text-status-redText">{formatNumber(record.fineAmount)} บาท</span>
            <span className={clsx("badge text-[10px]", record.fineStatus === "paid" ? "bg-[#77897F]/15 text-[#4F6258] dark:bg-[#77897F]/25 dark:text-[#D9E4DD]" : record.fineStatus === "waived" ? "bg-status-gray text-status-grayText" : "bg-status-red text-status-redText")}>
              {record.fineStatus === "paid" ? "ชำระแล้ว" : record.fineStatus === "waived" ? "ยกเว้นค่าปรับ" : "ค้างชำระ"}
            </span>
          </div>
        );
      }
      return <span className="text-xs font-medium text-status-greenText">ไม่มีค่าปรับ</span>;
    }
    if (record.status === "overdue") {
      return (
        <span className="font-semibold tabular-nums text-status-redText">
          ประมาณ {formatNumber(record.estimatedFine)} บาท
          {!compact ? (
            <span className="block text-[11px] font-normal text-ink-muted">เกินกำหนด {record.overdueDays} วัน</span>
          ) : null}
        </span>
      );
    }
    return <span className="text-ink-faint">—</span>;
  }

  async function handleFine(record: BorrowRecordDTO, action: "paid" | "waived") {
    if (fineBusy) return;
    let fineNote: string | undefined;
    if (action === "waived") {
      fineNote = window.prompt("กรุณากรอกเหตุผลในการยกเว้นค่าปรับ")?.trim();
      if (!fineNote) {
        toast("ต้องระบุเหตุผลการยกเว้นค่าปรับ", "error");
        return;
      }
    }
    if (action === "paid" && !window.confirm(`ยืนยันรับชำระค่าปรับ ${record.fineAmount} บาท?`)) return;
    setFineBusy(true);
    try {
      const response = await fetch(`/api/admin/borrows/${record.id}/fine`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, fineNote }),
      });
      const data = (await response.json()) as { error?: string; message?: string; receiptNo?: string };
      if (!response.ok) throw new Error(data.error ?? "ดำเนินการค่าปรับไม่สำเร็จ");
      toast(data.message ?? "บันทึกค่าปรับเรียบร้อยแล้ว", "success");
      router.refresh();
      if (action === "paid") {
        setFineReceiptRecord({
          ...record,
          fineStatus: "paid",
          finePaidAt: new Date(),
          receiptNo: data.receiptNo ?? null,
          fineHandlerName: currentAdminName,
        });
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "ดำเนินการค่าปรับไม่สำเร็จ", "error");
    } finally {
      setFineBusy(false);
    }
  }

  function renderActions(record: BorrowRecordDTO, fullWidth = false) {
    if (record.status === "pending") {
      return (
        <div className={clsx("flex items-center gap-1.5", fullWidth ? "flex-wrap" : "whitespace-nowrap")}>
          <button
            type="button"
            onClick={() => openDialog("approve", record)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            อนุมัติ
          </button>
          <button
            type="button"
            onClick={() => openDialog("reject", record)}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-status-red px-2.5 py-1.5 text-xs font-semibold text-status-redText transition hover:bg-red-200"
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ปฏิเสธ
          </button>
        </div>
      );
    }
    if (record.status === "borrowed" || record.status === "overdue") {
      return (
        <button
          type="button"
          onClick={() => openDialog("return", record)}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-primary-hover"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          รับคืน
        </button>
      );
    }
    if (record.status === "returned" && record.fineAmount > 0 && record.fineStatus === "unpaid") {
      return (
        <div className={clsx("flex items-center gap-1.5", fullWidth ? "flex-wrap" : "whitespace-nowrap")}>
          <button type="button" disabled={fineBusy} onClick={() => handleFine(record, "paid")} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white">รับชำระ</button>
          <button type="button" disabled={fineBusy} onClick={() => handleFine(record, "waived")} className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-muted">ยกเว้น</button>
        </div>
      );
    }
    if (record.status === "returned" && record.fineAmount > 0 && record.fineStatus === "paid") {
      return (
        <button type="button" onClick={() => setFineReceiptRecord(record)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-primary/20 bg-primary-soft px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:border-primary/40">
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          พิมพ์ใบเสร็จ
        </button>
      );
    }
    if (record.status === "returned" && record.fineAmount > 0 && record.fineStatus === "waived") {
      return <span className="text-xs font-medium text-ink-muted">ยกเว้นค่าปรับแล้ว</span>;
    }
    return <span className="text-xs text-ink-faint">ดำเนินการแล้ว</span>;
  }

  const activeDialogConfig = dialog ? DIALOG_CONFIG[dialog.type] : null;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="page-title">จัดการยืม–คืน</h1>
          <p className="page-subtitle">
            อนุมัติหรือปฏิเสธคำขอยืม บันทึกการยืมหน้าร้าน และรับคืนหนังสือพร้อมตัด/คืนสต็อกและคำนวณค่าปรับอัตโนมัติ
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button type="button" onClick={() => setScanOpen(true)} className="btn-outline w-full shrink-0 sm:w-auto">
            <ScanBarcode className="h-4 w-4" aria-hidden="true" />
            สแกนบาร์โค้ด / QR
          </button>
          <button type="button" onClick={openOnsiteModal} className="btn-primary w-full shrink-0 sm:w-auto">
            <BookPlus className="h-4 w-4" aria-hidden="true" />
            บันทึกยืมหน้าร้าน
          </button>
        </div>
      </header>

      {/* แท็บกรองสถานะ + ค้นหา */}
      <section className="card space-y-3 p-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="กรองตามสถานะ">
          {BORROW_TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={clsx(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                  active
                    ? "bg-primary text-white shadow-maroon"
                    : "border border-line bg-white text-ink-muted hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                )}
              >
                {item.label}
                <span
                  className={clsx(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums leading-none",
                    active ? "bg-white/20 text-white" : "bg-canvas text-ink-muted"
                  )}
                >
                  {formatNumber(counts[item.key] ?? 0)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหาชื่อนักศึกษา รหัสนักศึกษา ชื่อหนังสือ หรือรหัสหนังสือ..."
            aria-label="ค้นหารายการยืม–คืน"
            className="field-input pl-11"
          />
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title="ไม่พบรายการยืม–คืนตามเงื่อนไข"
          description={
            records.length === 0
              ? "ยังไม่มีรายการยืม–คืนในระบบ สามารถเริ่มบันทึกการยืมหน้าร้านได้จากปุ่มด้านบน"
              : "ลองเปลี่ยนแท็บสถานะหรือล้างคำค้นหาเพื่อดูรายการอื่น ๆ"
          }
          action={
            records.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setTab("all");
                  setQuery("");
                }}
                className="btn-outline"
              >
                แสดงรายการทั้งหมด
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {/* ตารางสำหรับจอคอมพิวเตอร์ */}
          <section className="card hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left">
                <thead>
                  <tr className="bg-canvas/80 text-xs font-semibold text-ink-muted">
                    <th scope="col" className="px-4 py-3 font-semibold">นักศึกษา</th>
                    <th scope="col" className="px-4 py-3 font-semibold">หนังสือ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">วันยืม–กำหนดคืน</th>
                    <th scope="col" className="px-4 py-3 font-semibold">สถานะ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">ค่าปรับ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70 text-sm">
                  {filtered.map((record) => (
                    <tr key={record.id} className="align-top transition hover:bg-canvas/50">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold leading-snug text-ink">{record.student.fullName}</p>
                        <p className="mt-0.5 text-xs tabular-nums text-ink-muted">{record.student.studentId ?? "-"}</p>
                        {record.student.department ? (
                          <p className="mt-0.5 text-[11px] text-ink-faint">{record.student.department}</p>
                        ) : null}
                      </td>
                      <td className="max-w-[230px] px-4 py-3.5">
                        <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">{record.book.title}</p>
                        <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
                          {record.book.bookCode} · {record.book.category}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-medium tabular-nums text-ink">
                          {record.borrowDate ? formatThaiDate(record.borrowDate) : "ยังไม่ได้รับอนุมัติ"}
                        </p>
                        {record.dueDate ? (
                          <p
                            className={clsx(
                              "mt-0.5 tabular-nums",
                              record.status === "overdue"
                                ? "font-semibold text-status-redText"
                                : "text-ink-muted"
                            )}
                          >
                            กำหนดคืน {formatThaiDate(record.dueDate)}
                          </p>
                        ) : null}
                        {record.returnedAt ? (
                          <p className="mt-0.5 tabular-nums text-status-greenText">
                            คืนเมื่อ {formatThaiDate(record.returnedAt)}
                          </p>
                        ) : null}
                        <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">
                          ยื่นคำขอ {formatThaiDateTime(record.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={record.status} />
                        {record.note && (record.status === "rejected" || record.status === "pending") ? (
                          <p className="mt-1 line-clamp-2 max-w-[170px] text-[11px] leading-relaxed text-ink-muted">
                            {record.note}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 text-xs">{renderFine(record)}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          {renderActions(record)}
                          <button
                            type="button"
                            onClick={() => setSlipRecord(record)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            พิมพ์ใบยืม/ใบเสร็จ
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* การ์ดสำหรับจอแท็บเล็ต/มือถือ */}
          <section className="space-y-3 lg:hidden" aria-label="รายการยืม–คืน">
            {filtered.map((record) => (
              <article key={record.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug text-ink">{record.student.fullName}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
                      {record.student.studentId ?? "-"}
                      {record.student.department ? ` · ${record.student.department}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={record.status} className="shrink-0" />
                </div>

                <div className="mt-3 rounded-lg bg-canvas/80 px-3.5 py-2.5">
                  <p className="text-sm font-medium leading-snug text-ink">{record.book.title}</p>
                  <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
                    {record.book.bookCode} · {record.book.category}
                  </p>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-ink-muted">วันที่ยืม</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-ink">
                      {record.borrowDate ? formatThaiDate(record.borrowDate) : "ยังไม่ได้รับอนุมัติ"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">กำหนดคืน</dt>
                    <dd
                      className={clsx(
                        "mt-0.5 font-semibold tabular-nums",
                        record.status === "overdue" ? "text-status-redText" : "text-ink"
                      )}
                    >
                      {record.dueDate ? formatThaiDate(record.dueDate) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">วันที่คืน</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-ink">
                      {record.returnedAt ? formatThaiDate(record.returnedAt) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">ค่าปรับ</dt>
                    <dd className="mt-0.5">{renderFine(record, true)}</dd>
                  </div>
                </dl>

                {record.note && record.status === "rejected" ? (
                  <p className="mt-3 rounded-lg bg-status-red px-3 py-2 text-xs leading-relaxed text-status-redText">
                    เหตุผลที่ไม่อนุมัติ: {record.note}
                  </p>
                ) : null}

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                  <span className="text-[11px] tabular-nums text-ink-faint">
                    ยื่นคำขอ {formatThaiDateTime(record.createdAt)}
                  </span>
                  {renderActions(record, true)}
                </div>
                <button
                  type="button"
                  onClick={() => setSlipRecord(record)}
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  พิมพ์ใบยืม/ใบเสร็จค่าปรับ
                </button>
              </article>
            ))}
          </section>
        </>
      )}

      {/* Confirmation Dialog สำหรับการเปลี่ยนสถานะสำคัญ */}
      <ConfirmDialog
        open={dialog !== null}
        title={activeDialogConfig?.title ?? ""}
        confirmLabel={activeDialogConfig?.confirmLabel}
        variant={activeDialogConfig?.variant ?? "primary"}
        loading={busy}
        onConfirm={runAction}
        onCancel={closeDialog}
        description={
          dialog ? (
            dialog.type === "approve" ? (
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
            ) : dialog.type === "reject" ? (
              <>
                <p>
                  ต้องการปฏิเสธคำขอยืมของ{" "}
                  <span className="font-semibold text-ink">{dialog.record.student.fullName}</span> สำหรับหนังสือ{" "}
                  <span className="font-semibold text-ink">“{dialog.record.book.title}”</span> ใช่หรือไม่
                </p>
                <label htmlFor="reject-note" className="mt-3 block text-xs font-medium text-ink">
                  เหตุผลประกอบ (ไม่บังคับ)
                </label>
                <textarea
                  id="reject-note"
                  rows={2}
                  maxLength={300}
                  value={rejectNote}
                  onChange={(event) => setRejectNote(event.target.value)}
                  placeholder="เช่น หนังสือถูกจองโดยรายวิชาอื่น"
                  className="field-input mt-1 resize-none text-sm"
                />
              </>
            ) : dialog.record.estimatedFine > 0 ? (
              <>
                <p>
                  ยืนยันการรับคืนหนังสือ{" "}
                  <span className="font-semibold text-ink">“{dialog.record.book.title}”</span> จาก{" "}
                  <span className="font-semibold text-ink">{dialog.record.student.fullName}</span> ใช่หรือไม่
                </p>
                <p className="mt-2.5 flex items-start gap-2 rounded-lg bg-status-red px-3 py-2.5 text-xs font-medium leading-relaxed text-status-redText">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    หนังสือเกินกำหนดคืน {dialog.record.overdueDays} วัน ค่าปรับที่ต้องชำระ{" "}
                    <span className="font-bold tabular-nums">{formatNumber(dialog.record.estimatedFine)} บาท</span>{" "}
                    (อัตรา {FINE_PER_DAY} บาท/วัน) ระบบจะบันทึกค่าปรับและคืนสต็อก +1 เล่มอัตโนมัติ
                  </span>
                </p>
              </>
            ) : (
              <>
                <p>
                  ยืนยันการรับคืนหนังสือ{" "}
                  <span className="font-semibold text-ink">“{dialog.record.book.title}”</span> จาก{" "}
                  <span className="font-semibold text-ink">{dialog.record.student.fullName}</span> ใช่หรือไม่
                </p>
                <p className="mt-2.5 rounded-lg bg-status-green px-3 py-2.5 text-xs font-medium leading-relaxed text-status-greenText">
                  คืนภายในกำหนด ไม่มีค่าปรับ ระบบจะคืนจำนวนหนังสือคงเหลือ +1 เล่ม
                </p>
              </>
            )
          ) : null
        }
      />

      {/* Modal ตัวอย่าง/พิมพ์ใบยืมหรือใบเสร็จค่าปรับ */}
      <BorrowSlip record={slipRecord} onClose={() => setSlipRecord(null)} />
      <FineReceiptModal open={Boolean(fineReceiptRecord)} record={fineReceiptRecord} onClose={() => setFineReceiptRecord(null)} />
      <BarcodeQuickModal
        open={scanOpen}
        onClose={() => {
          setScanOpen(false);
          if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            if (url.searchParams.has("scan")) {
              url.searchParams.delete("scan");
              window.history.replaceState(null, "", url.toString());
            }
          }
          router.refresh();
        }}
      />

      {/* Modal บันทึกการยืมหน้าร้าน */}
      <Modal
        open={onsiteOpen}
        title="บันทึกการยืมหน้าร้าน"
        description={`สำหรับผู้ดูแลระบบบันทึกการยืมให้แก่นักศึกษาที่มารับหนังสือด้วยตนเอง กำหนดคืนภายใน ${LOAN_DAYS} วัน`}
        onClose={closeOnsiteModal}
        busy={onsiteBusy}
        size="lg"
      >
        <form onSubmit={handleOnsiteSubmit} noValidate className="space-y-4">
          {onsiteError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-status-red px-3.5 py-3 text-sm font-medium leading-relaxed text-status-redText"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{onsiteError}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="onsite-student-id" className="field-label">
              รหัสนักศึกษา (10 หลัก) <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                aria-hidden="true"
              />
              <input
                id="onsite-student-id"
                list="onsite-student-list"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={10}
                value={onsiteStudentId}
                onChange={(event) => {
                  setOnsiteStudentId(digitsOnly(event.target.value).slice(0, 10));
                  setOnsiteError(null);
                }}
                placeholder="พิมพ์รหัสนักศึกษา หรือเลือกรายชื่อจากรายการ"
                className="field-input pl-11 tabular-nums tracking-wide"
                disabled={onsiteBusy}
              />
              <datalist id="onsite-student-list">
                {students.map((student) => (
                  <option key={student.id} value={student.studentId ?? ""}>
                    {student.fullName} · {student.department ?? "-"}
                  </option>
                ))}
              </datalist>
            </div>

            {onsiteStudentId.length === 10 && matchedStudent ? (
              <div
                className={clsx(
                  "mt-2 rounded-lg px-3.5 py-2.5 text-xs leading-relaxed",
                  matchedStudent.isActive
                    ? "bg-status-green text-status-greenText"
                    : "bg-status-red text-status-redText"
                )}
              >
                <p className="font-semibold">
                  {matchedStudent.fullName}{" "}
                  {matchedStudent.isActive ? "" : "(บัญชีถูกระงับการใช้งาน)"}
                </p>
                <p className="mt-0.5">
                  {matchedStudent.department ?? "-"} · ระดับชั้น {matchedStudent.level ?? "-"} · ยืม/ขอค้างอยู่{" "}
                  <span className="font-semibold tabular-nums">
                    {matchedStudent.activeCount}/{MAX_ACTIVE_BORROWS}
                  </span>{" "}
                  เล่ม
                </p>
              </div>
            ) : onsiteStudentId.length === 10 && !matchedStudent ? (
              <p className="mt-2 rounded-lg bg-status-red px-3.5 py-2.5 text-xs font-medium text-status-redText">
                ไม่พบนักศึกษาตามรหัสนี้ในระบบ กรุณาตรวจสอบรหัสนักศึกษาอีกครั้ง
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-ink-muted">
                พิมพ์รหัสนักศึกษา 10 หลัก หรือเลือกจากรายการที่ระบบแนะนำ ระบบจะแสดงชื่อนักศึกษาให้ตรวจสอบก่อนบันทึก
              </p>
            )}
          </div>

          <div>
            <label htmlFor="onsite-book" className="field-label">
              หนังสือที่ต้องการให้ยืม <span className="text-primary">*</span>
            </label>
            <select
              id="onsite-book"
              value={onsiteBookId}
              onChange={(event) => {
                setOnsiteBookId(event.target.value);
                setOnsiteError(null);
              }}
              className="field-input"
              disabled={onsiteBusy}
            >
              <option value="">-- เลือกหนังสือ (แสดงเฉพาะเล่มที่มีในคลัง) --</option>
              {availableBooks.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.bookCode} · {book.title} (คงเหลือ {book.availableQty} เล่ม)
                </option>
              ))}
            </select>
            {availableBooks.length === 0 ? (
              <p className="mt-1.5 text-xs font-medium text-status-redText">
                ขณะนี้ไม่มีหนังสือที่มีจำนวนคงเหลือพร้อมให้ยืม
              </p>
            ) : null}
            {selectedBook ? (
              <p className="mt-2 rounded-lg bg-canvas px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
                ผู้แต่ง {selectedBook.author} · หมวด {selectedBook.category} · ชั้นวาง {selectedBook.shelfLocation} ·
                คงเหลือ <span className="font-semibold tabular-nums text-ink">{selectedBook.availableQty}</span> /{" "}
                {selectedBook.totalQty} เล่ม
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="onsite-note" className="field-label">
              หมายเหตุ (ไม่บังคับ)
            </label>
            <input
              id="onsite-note"
              type="text"
              maxLength={300}
              value={onsiteNote}
              onChange={(event) => setOnsiteNote(event.target.value)}
              placeholder="เช่น นักศึกษาแสดงบัตรประชาชนที่เคาน์เตอร์ห้องสมุด"
              className="field-input"
              disabled={onsiteBusy}
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={closeOnsiteModal} disabled={onsiteBusy} className="btn-outline">
              ยกเลิก
            </button>
            <button type="submit" disabled={onsiteBusy} className="btn-primary">
              {onsiteBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <BookPlus className="h-4 w-4" aria-hidden="true" />
              )}
              {onsiteBusy ? "กำลังบันทึก..." : "บันทึกการยืม"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
