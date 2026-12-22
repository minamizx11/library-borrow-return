"use client";

import {
  BookOpen,
  CircleAlert,
  Loader2,
  QrCode,
  ScanBarcode,
  Search,
  Undo2,
  UserCheck,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { BookCover } from "@/components/BookCover";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/Toast";
import { FINE_PER_DAY, LOAN_DAYS, MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { formatNumber, formatThaiDate } from "@/lib/date";
import { digitsOnly } from "@/lib/mask";

type LookupBook = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  shelfLocation: string;
  coverUrl: string | null;
  totalQty: number;
  availableQty: number;
};

type ActiveBorrow = {
  id: number;
  status: string;
  dueDate: string | null;
  overdueDays: number;
  estimatedFine: number;
  student: {
    id: number;
    fullName: string;
    studentId: string | null;
    department: string | null;
  };
};

type StudentInfo = {
  id: number;
  studentId: string;
  fullName: string;
  department: string | null;
  level: string | null;
  isActive: boolean;
  activeCount: number;
};

type ConfirmState = { type: "borrow" } | { type: "return"; borrow: ActiveBorrow } | null;

/**
 * Modal "สแกนบาร์โค้ด / QR" — ใช้ได้ทั้งหน้าแดชบอร์ดและหน้าจัดการยืม–คืน
 * รองรับการยิง QR บัตรสมาชิก (รหัสนักศึกษา 10 หลัก) และบาร์โค้ดหนังสือ (เช่น GB-001)
 * ด้วยเครื่องยิงแบบพิมพ์+Enter หรือพิมพ์รหัสและกดปุ่มด้วยมือ จากนั้นยืมหรือรับคืนได้ทันที
 */
export function BarcodeQuickModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();

  const studentInputRef = useRef<HTMLInputElement>(null);
  const bookInputRef = useRef<HTMLInputElement>(null);
  const studentRequestRef = useRef(0);
  const bookRequestRef = useRef(0);

  const [studentId, setStudentId] = useState("");
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentInfo | null>(null);

  const [code, setCode] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [book, setBook] = useState<LookupBook | null>(null);
  const [activeBorrows, setActiveBorrows] = useState<ActiveBorrow[]>([]);

  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // รีเซ็ตสถานะทุกครั้งที่เปิด Modal ใหม่
  useEffect(() => {
    if (!open) return;
    studentRequestRef.current += 1;
    bookRequestRef.current += 1;
    setStudentId("");
    setStudentBusy(false);
    setStudentError(null);
    setStudent(null);
    setCode("");
    setLookupBusy(false);
    setLookupError(null);
    setBook(null);
    setActiveBorrows([]);
    setConfirm(null);
    setActionBusy(false);
  }, [open]);

  const lookupStudent = useCallback(async (raw: string) => {
    const normalized = digitsOnly(raw).slice(0, 10);
    const requestId = ++studentRequestRef.current;
    if (normalized.length !== 10) {
      setStudent(null);
      setStudentBusy(false);
      setStudentError("รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก กรุณาตรวจสอบอีกครั้ง");
      return;
    }
    setStudentBusy(true);
    setStudentError(null);
    try {
      const response = await fetch(`/api/admin/students/lookup?studentId=${encodeURIComponent(normalized)}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as { error?: string; student?: StudentInfo };
      if (requestId !== studentRequestRef.current) return;
      if (!response.ok || !data.student) {
        setStudent(null);
        setStudentError(data.error ?? "ไม่พบนักศึกษาตามรหัสที่ระบุ");
        return;
      }
      setStudent(data.student);
      setStudentError(null);
      setStudentId(data.student.studentId);
    } catch {
      if (requestId === studentRequestRef.current) {
        setStudent(null);
        setStudentError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
      }
    } finally {
      if (requestId === studentRequestRef.current) setStudentBusy(false);
    }
  }, []);

  const fetchBook = useCallback(async (rawCode: string, silent = false) => {
    const normalized = rawCode.trim().toUpperCase();
    const requestId = ++bookRequestRef.current;
    if (!normalized) {
      if (!silent) setLookupError("กรุณายิงบาร์โค้ดหรือพิมพ์รหัสหนังสือก่อนค้นหา");
      return;
    }
    if (!silent) {
      setLookupBusy(true);
      setLookupError(null);
    }
    try {
      const response = await fetch(`/api/admin/books/lookup?code=${encodeURIComponent(normalized)}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as {
        error?: string;
        book?: LookupBook;
        activeBorrows?: ActiveBorrow[];
      };
      if (requestId !== bookRequestRef.current) return;
      if (!response.ok || !data.book) {
        if (!silent) {
          setBook(null);
          setActiveBorrows([]);
          setLookupError(data.error ?? "ไม่พบหนังสือตามรหัสนี้ กรุณาตรวจสอบอีกครั้ง");
        }
        return;
      }
      setBook(data.book);
      setActiveBorrows(data.activeBorrows ?? []);
      setLookupError(null);
      setCode(data.book.bookCode);
    } catch {
      if (!silent) setLookupError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      if (!silent && requestId === bookRequestRef.current) setLookupBusy(false);
    }
  }, []);

  // ตรวจสอบรหัสนักศึกษาอัตโนมัติเมื่อสแกน QR หรือพิมพ์ครบ 10 หลัก
  useEffect(() => {
    if (!open) return;
    if (studentId.length !== 10) {
      studentRequestRef.current += 1;
      setStudent(null);
      setStudentError(null);
      setStudentBusy(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void lookupStudent(studentId);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open, studentId, lookupStudent]);

  // เลื่อนโฟกัสไปช่องถัดไปเมื่อสแกนรายการแรกสำเร็จ เพื่อสแกนต่อได้เร็วขึ้น
  useEffect(() => {
    if (!open || !student || book) return;
    bookInputRef.current?.focus();
  }, [open, student, book]);

  function handleStudentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (studentBusy || actionBusy) return;
    void lookupStudent(studentId);
  }

  function handleBookSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookupBusy || actionBusy) return;
    void fetchBook(code);
  }

  function closeModal() {
    if (actionBusy || lookupBusy) return;
    onClose();
  }

  function requestBorrow() {
    if (!book || !student || actionBusy) return;
    if (!student.isActive) {
      setStudentError("บัญชีนักศึกษารายนี้ถูกระงับการใช้งาน ไม่สามารถบันทึกการยืมได้");
      return;
    }
    if (student.activeCount >= MAX_ACTIVE_BORROWS) {
      setStudentError(`นักศึกษารายนี้มียอดยืม/คำขอค้างอยู่ครบโควตา ${MAX_ACTIVE_BORROWS} เล่มแล้ว ไม่สามารถยืมเพิ่มได้`);
      return;
    }
    if (book.availableQty <= 0) {
      toast("หนังสือเล่มนี้ถูกยืมหมดแล้ว กรุณาเลือกเล่มอื่น", "error");
      return;
    }
    setConfirm({ type: "borrow" });
  }

  async function runConfirmedAction() {
    if (!confirm || !book || actionBusy) return;
    setActionBusy(true);
    try {
      if (confirm.type === "borrow") {
        if (!student) return;
        const response = await fetch("/api/admin/borrows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: student.studentId,
            bookId: book.id,
            note: "บันทึกการยืมด่วนผ่านการสแกนบาร์โค้ด/QR",
          }),
        });
        const data = (await response.json()) as { error?: string; message?: string };
        if (!response.ok) {
          toast(data.error ?? "บันทึกการยืมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
          setConfirm(null);
          return;
        }
        toast(data.message ?? "บันทึกการยืมด่วนเรียบร้อยแล้ว", "success");
        setConfirm(null);
        // เคลียร์นักศึกษาเพื่อสแกนบัตรสมาชิกคนถัดไป และอัปเดตจำนวนคงเหลือของหนังสือเล่มเดิม
        studentRequestRef.current += 1;
        setStudentId("");
        setStudent(null);
        setStudentError(null);
        await fetchBook(book.bookCode, true);
        router.refresh();
        window.setTimeout(() => studentInputRef.current?.focus(), 0);
      } else {
        const response = await fetch(`/api/admin/borrows/${confirm.borrow.id}/return`, { method: "POST" });
        const data = (await response.json()) as { error?: string; message?: string };
        if (!response.ok) {
          toast(data.error ?? "รับคืนหนังสือไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
          setConfirm(null);
          await fetchBook(book.bookCode, true);
          router.refresh();
          return;
        }
        toast(data.message ?? "รับคืนหนังสือเรียบร้อยแล้ว", "success");
        setConfirm(null);
        await fetchBook(book.bookCode, true);
        router.refresh();
      }
    } catch {
      toast("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    } finally {
      setActionBusy(false);
    }
  }

  const confirmBorrow = confirm?.type === "borrow";
  const studentBlocked = Boolean(
    student && (!student.isActive || student.activeCount >= MAX_ACTIVE_BORROWS),
  );
  const canBorrow = Boolean(
    book && student && !studentBlocked && book.availableQty > 0 && !studentBusy && !lookupBusy,
  );

  return (
    <>
      <Modal
        open={open}
        title="สแกนบาร์โค้ด / QR — ยืม–คืนด่วน"
        description={`ยิง QR บัตรสมาชิก (รหัสนักศึกษา 10 หลัก) และบาร์โค้ดหนังสือ (เช่น GB-001) แล้วกด Enter หรือพิมพ์รหัสด้วยมือเพื่อยืม–คืนทันที (ยืมได้ครั้งละ ${LOAN_DAYS} วัน)`}
        onClose={closeModal}
        busy={actionBusy || lookupBusy}
        size="xl"
      >
        <div className="space-y-4">
          {/* ขั้นที่ 1–2: ช่องสแกน/กรอกรหัสนักศึกษาและรหัสหนังสือ */}
          <div className="grid gap-3.5 lg:grid-cols-2">
            <section className="rounded-xl border border-line/70 bg-canvas/40 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-ink">1. QR บัตรสมาชิก</h3>
                  <p className="text-[11px] leading-relaxed text-ink-muted">
                    สแกน QR บนบัตรสมาชิกดิจิทัล หรือพิมพ์รหัสนักศึกษา 10 หลัก
                  </p>
                </div>
              </div>
              <form onSubmit={handleStudentSubmit} className="mt-3 space-y-2">
                <label htmlFor="barcode-student-id" className="field-label text-xs">
                  รหัสนักศึกษา (10 หลัก) <span className="text-primary">*</span>
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <UserRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                      aria-hidden="true"
                    />
                    <input
                      ref={studentInputRef}
                      id="barcode-student-id"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={10}
                      value={studentId}
                      onChange={(event) => {
                        setStudentId(digitsOnly(event.target.value).slice(0, 10));
                        setStudentError(null);
                      }}
                      autoFocus
                      placeholder="ยิง QR หรือพิมพ์ เช่น 6601100001"
                      className="field-input pl-11 tabular-nums tracking-wide"
                      disabled={actionBusy}
                    />
                  </div>
                  <button type="submit" disabled={studentBusy || actionBusy} className="btn-outline shrink-0 px-3.5 py-2.5">
                    {studentBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Search className="h-4 w-4" aria-hidden="true" />
                    )}
                    ตรวจสอบ
                  </button>
                </div>

                {studentBusy ? (
                  <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    กำลังตรวจสอบข้อมูลนักศึกษา...
                  </p>
                ) : null}

                {studentError ? (
                  <p role="alert" className="rounded-lg bg-status-red px-3 py-2 text-xs font-medium leading-relaxed text-status-redText">
                    {studentError}
                  </p>
                ) : null}

                {student ? (
                  <div
                    className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                      !studentBlocked
                        ? "bg-[#77897F]/15 text-[#3F5249] dark:bg-[#77897F]/25 dark:text-[#D9E4DD]"
                        : "bg-status-red text-status-redText"
                    }`}
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {student.fullName}
                      {!student.isActive ? " (บัญชีถูกระงับการใช้งาน)" : ""}
                    </p>
                    <p className="mt-0.5 tabular-nums">
                      รหัส {student.studentId} · {student.department ?? "-"} · ระดับชั้น {student.level ?? "-"} · ยืม/ขอค้างอยู่{" "}
                      <span className="font-semibold">
                        {student.activeCount}/{MAX_ACTIVE_BORROWS}
                      </span>{" "}
                      เล่ม
                    </p>
                  </div>
                ) : null}
              </form>
            </section>

            <section className="rounded-xl border border-line/70 bg-canvas/40 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-dark">
                  <ScanBarcode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-ink">2. บาร์โค้ดหนังสือ</h3>
                  <p className="text-[11px] leading-relaxed text-ink-muted">
                    ยิงบาร์โค้ดหรือพิมพ์รหัสหนังสือ เช่น GB-001 แล้วกด Enter
                  </p>
                </div>
              </div>
              <form onSubmit={handleBookSubmit} className="mt-3 space-y-2">
                <label htmlFor="barcode-book-code" className="field-label text-xs">
                  รหัสหนังสือ / บาร์โค้ด <span className="text-primary">*</span>
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <ScanBarcode
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-primary"
                      aria-hidden="true"
                    />
                    <input
                      ref={bookInputRef}
                      id="barcode-book-code"
                      type="text"
                      value={code}
                      onChange={(event) => {
                        setCode(event.target.value.toUpperCase());
                        setLookupError(null);
                      }}
                      autoComplete="off"
                      maxLength={20}
                      placeholder="ยิงบาร์โค้ดหรือพิมพ์ เช่น GB-001"
                      className="field-input pl-11 font-mono tracking-wide"
                      disabled={lookupBusy || actionBusy}
                    />
                  </div>
                  <button type="submit" disabled={lookupBusy || actionBusy} className="btn-primary shrink-0 px-3.5 py-2.5">
                    {lookupBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Search className="h-4 w-4" aria-hidden="true" />
                    )}
                    {lookupBusy ? "กำลังค้นหา..." : "ค้นหาหนังสือ"}
                  </button>
                </div>
                {lookupError ? (
                  <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-status-red px-3 py-2 text-xs font-medium leading-relaxed text-status-redText">
                    <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {lookupError}
                  </p>
                ) : null}
              </form>
            </section>
          </div>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            รองรับเครื่องยิงบาร์โค้ด/QR แบบ USB หรือ Bluetooth ที่ทำงานเสมือนคีย์บอร์ด (พิมพ์รหัสและกด Enter อัตโนมัติ)
            หรือจะพิมพ์รหัสแล้วกดปุ่ม “ตรวจสอบ” / “ค้นหาหนังสือ” ก็ได้ — สแกนช่องใดก่อนก็ได้
          </p>

          {book ? (
            <>
              {/* ข้อมูลหนังสือที่พบ */}
              <div className="flex gap-3.5 rounded-xl border border-line/70 bg-canvas/60 p-3.5">
                <span className="relative block h-[104px] w-[78px] shrink-0 overflow-hidden rounded-lg bg-primary-soft shadow-soft ring-1 ring-line">
                  <BookCover title={book.title} coverUrl={book.coverUrl} author={book.author} code={book.bookCode} category={book.category} compact />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-display text-sm font-bold leading-snug text-ink sm:text-base">
                    {book.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {book.author} · <span className="font-mono tabular-nums">{book.bookCode}</span> · {book.category}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-faint">ชั้นวาง {book.shelfLocation}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
                        book.availableQty > 0
                          ? "bg-[#77897F]/15 text-[#4F6258] dark:bg-[#77897F]/25 dark:text-[#D9E4DD]"
                          : "bg-status-red text-status-redText"
                      }`}
                    >
                      คงเหลือ {formatNumber(book.availableQty)} / {formatNumber(book.totalQty)} เล่ม
                    </span>
                    {book.availableQty <= 0 ? (
                      <span className="text-xs font-medium text-status-redText">หนังสือหมดสต็อก — ยืมไม่ได้จนกว่าจะมีการคืน</span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {/* ยืมด่วน */}
                <section className="rounded-xl border border-line/70 p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display text-sm font-bold text-ink">ยืมด่วนหน้าร้าน</h3>
                      <p className="text-[11px] text-ink-muted">บันทึกการยืมทันที (ตัดสต็อก 1 เล่ม · กำหนดคืน {LOAN_DAYS} วัน)</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {!student ? (
                      <p className="rounded-lg border border-dashed border-line bg-canvas/60 px-3 py-2.5 text-xs leading-relaxed text-ink-muted">
                        สแกน QR บัตรสมาชิกหรือกรอกรหัสนักศึกษาในช่องที่ 1 เพื่อเปิดใช้งานปุ่มยืมด่วน
                      </p>
                    ) : null}

                    <button
                      type="button"
                      onClick={requestBorrow}
                      disabled={actionBusy || !canBorrow}
                      className="btn-success w-full"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      บันทึกการยืมด่วน
                    </button>
                    {book.availableQty <= 0 ? (
                      <p className="text-[11px] leading-relaxed text-status-redText">
                        ไม่สามารถยืมด่วนได้เนื่องจากหนังสือหมดสต็อก
                      </p>
                    ) : null}
                  </div>
                </section>

                {/* รับคืนด่วน */}
                <section className="rounded-xl border border-line/70 p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-dark">
                      <Undo2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display text-sm font-bold text-ink">รับคืนด่วน</h3>
                      <p className="text-[11px] text-ink-muted">
                        เลือกผู้ยืมที่ต้องการรับคืน (คืนสต็อก +1 เล่ม · ค่าปรับ {FINE_PER_DAY} บาท/วันหากเกินกำหนด)
                      </p>
                    </div>
                  </div>

                  {activeBorrows.length === 0 ? (
                    <p className="mt-3 rounded-lg bg-canvas/80 px-3.5 py-3 text-xs leading-relaxed text-ink-muted">
                      ขณะนี้ไม่มีรายการที่กำลังยืมหนังสือเล่มนี้อยู่ จึงไม่มีรายการให้รับคืน
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {activeBorrows.map((borrow) => (
                        <li
                          key={borrow.id}
                          className="flex flex-col gap-2 rounded-lg border border-line/70 bg-canvas/50 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold leading-snug text-ink">{borrow.student.fullName}</p>
                            <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                              รหัส {borrow.student.studentId ?? "-"} · กำหนดคืน{" "}
                              {borrow.dueDate ? formatThaiDate(borrow.dueDate) : "-"}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <StatusBadge status={borrow.status} />
                              {borrow.overdueDays > 0 ? (
                                <span className="text-[11px] font-semibold tabular-nums text-status-redText">
                                  เกินกำหนด {borrow.overdueDays} วัน · ค่าปรับประมาณ {formatNumber(borrow.estimatedFine)} บาท
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (!actionBusy) setConfirm({ type: "return", borrow });
                            }}
                            disabled={actionBusy}
                            className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-60"
                          >
                            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                            รับคืน
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-dashed border-line bg-canvas/50 px-4 py-3 text-xs leading-relaxed text-ink-muted">
              สแกนบาร์โค้ดหรือรหัสหนังสือเพื่อแสดงข้อมูลหนังสือ รายการยืมที่ค้างอยู่ และปุ่มยืม–คืนด่วน
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirm !== null}
        title={confirmBorrow ? "ยืนยันการยืมด่วน?" : "ยืนยันการรับคืนหนังสือ?"}
        confirmLabel={confirmBorrow ? "ยืนยันการยืม" : "รับคืนหนังสือ"}
        variant={confirmBorrow ? "success" : "primary"}
        loading={actionBusy}
        onConfirm={runConfirmedAction}
        onCancel={() => {
          if (!actionBusy) setConfirm(null);
        }}
        description={
          confirm && book ? (
            confirmBorrow && student ? (
              <>
                <p>
                  ต้องการบันทึกการยืมหนังสือ{" "}
                  <span className="font-semibold text-ink">“{book.title}”</span> ให้{" "}
                  <span className="font-semibold text-ink">{student.fullName}</span> (
                  <span className="tabular-nums">{student.studentId}</span>) ใช่หรือไม่
                </p>
                <ul className="mt-2.5 space-y-1 rounded-lg bg-canvas px-3.5 py-2.5 text-xs leading-relaxed">
                  <li>• ระบบจะตัดจำนวนหนังสือคงเหลือลง 1 เล่มทันที</li>
                  <li>• กำหนดวันครบกำหนดคืนภายใน {LOAN_DAYS} วันนับจากเวลาที่บันทึก</li>
                </ul>
              </>
            ) : confirm.type === "return" ? (
              <>
                <p>
                  ยืนยันการรับคืนหนังสือ{" "}
                  <span className="font-semibold text-ink">“{book.title}”</span> จาก{" "}
                  <span className="font-semibold text-ink">{confirm.borrow.student.fullName}</span> (
                  <span className="tabular-nums">{confirm.borrow.student.studentId ?? "-"}</span>) ใช่หรือไม่
                </p>
                {confirm.borrow.estimatedFine > 0 ? (
                  <p className="mt-2.5 flex items-start gap-2 rounded-lg bg-status-red px-3 py-2.5 text-xs font-medium leading-relaxed text-status-redText">
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      หนังสือเกินกำหนดคืน {confirm.borrow.overdueDays} วัน ค่าปรับที่ต้องชำระ{" "}
                      <span className="font-bold tabular-nums">{formatNumber(confirm.borrow.estimatedFine)} บาท</span>{" "}
                      (อัตรา {FINE_PER_DAY} บาท/วัน) ระบบจะบันทึกค่าปรับและคืนสต็อก +1 เล่มอัตโนมัติ
                    </span>
                  </p>
                ) : (
                  <p className="mt-2.5 rounded-lg bg-status-green px-3 py-2.5 text-xs font-medium leading-relaxed text-status-greenText">
                    คืนภายในกำหนด ไม่มีค่าปรับ ระบบจะคืนจำนวนหนังสือคงเหลือ +1 เล่ม
                  </p>
                )}
              </>
            ) : null
          ) : null
        }
      />
    </>
  );
}
