"use client";

import { AlertCircle, BookOpen, CalendarDays, Info, Loader2, Plus, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { Modal } from "@/components/ui/Modal";
import { FINE_PER_DAY, LOAN_PERIOD_DAYS, MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { addDays, formatThaiDate } from "@/lib/date";
import { sendJson } from "@/lib/http";

export type WalkInStudentOption = {
  studentId: string;
  fullName: string;
  department: string | null;
  level: string | null;
  inUseCount: number;
};

export type WalkInBookOption = {
  id: number;
  bookCode: string;
  title: string;
  availableQty: number;
};

type NewBorrowButtonProps = {
  students: WalkInStudentOption[];
  books: WalkInBookOption[];
};

/**
 * ปุ่ม "บันทึกการยืมใหม่" + หน้าต่างฟอร์มสำหรับนักศึกษาที่มารับหนังสือหน้าเคาน์เตอร์
 * เมื่อบันทึกสำเร็จ ระบบจะอนุมัติทันที ตัดสต็อก 1 เล่ม และกำหนดคืนภายใน 7 วัน
 */
export function NewBorrowButton({ students, books }: NewBorrowButtonProps) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [bookId, setBookId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const selectedStudent = useMemo(() => students.find((item) => item.studentId === studentId) ?? null, [students, studentId]);
  const selectedBook = useMemo(() => books.find((item) => String(item.id) === bookId) ?? null, [books, bookId]);
  const dueDateLabel = useMemo(() => formatThaiDate(addDays(new Date(), LOAN_PERIOD_DAYS), "long"), []);

  const availableStudents = students.filter((student) => student.inUseCount < MAX_ACTIVE_BORROWS);

  function resetForm() {
    setStudentId("");
    setBookId("");
    setErrors({});
  }

  function handleClose() {
    if (loading) return;
    setOpen(false);
    setErrors({});
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const nextErrors: Record<string, string> = {};
    if (!studentId) nextErrors.studentId = "กรุณาเลือกรหัสนักศึกษา";
    if (!bookId) nextErrors.bookId = "กรุณาเลือกหนังสือที่ต้องการยืม";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const result = await sendJson<{ message: string }>("/api/admin/borrows", "POST", {
      studentId,
      bookId: Number(bookId),
    });
    setLoading(false);

    if (!result.ok) {
      if (result.fieldErrors) setErrors(result.fieldErrors);
      toast.error(result.error);
      return;
    }

    toast.success(result.data.message);
    resetForm();
    setOpen(false);
    router.push("/admin/borrows?status=borrowed");
    router.refresh();
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-primary btn-sm shrink-0">
        <Plus className="h-4 w-4" aria-hidden="true" />
        บันทึกการยืมใหม่
      </button>

      <Modal
        open={open}
        onClose={handleClose}
        title="บันทึกการยืมใหม่ (หน้าเคาน์เตอร์)"
        description="สำหรับนักศึกษาที่มารับหนังสือด้วยตนเอง ระบบจะอนุมัติและตัดจำนวนหนังสือคงเหลือทันที"
        size="md"
        closeOnOverlay={!loading}
        footer={
          <>
            <button type="button" onClick={handleClose} disabled={loading} className="btn-secondary">
              ยกเลิก
            </button>
            <button
              type="submit"
              form="walk-in-borrow-form"
              disabled={loading || students.length === 0 || books.length === 0}
              className="btn-primary"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BookOpen className="h-4 w-4" aria-hidden="true" />}
              {loading ? "กำลังบันทึก..." : "ยืนยันบันทึกการยืม"}
            </button>
          </>
        }
      >
        <form id="walk-in-borrow-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* เลือกนักศึกษา */}
          <div>
            <label htmlFor="walkin-student" className="label">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-4 w-4 text-primary" aria-hidden="true" />
                รหัสนักศึกษา
              </span>
            </label>
            <select
              id="walkin-student"
              name="studentId"
              value={studentId}
              onChange={(event) => {
                setStudentId(event.target.value);
                setErrors((current) => ({ ...current, studentId: "" }));
              }}
              className={`select ${errors.studentId ? "border-red-300" : ""}`}
              aria-invalid={Boolean(errors.studentId)}
            >
              <option value="">— เลือกนักศึกษาจากรายชื่อ —</option>
              {students.map((student) => {
                const full = student.inUseCount >= MAX_ACTIVE_BORROWS;
                return (
                  <option key={student.studentId} value={student.studentId} disabled={full}>
                    {student.studentId} · {student.fullName} ({full ? `ครบโควตา ${student.inUseCount}/${MAX_ACTIVE_BORROWS} เล่ม` : `ใช้ไป ${student.inUseCount}/${MAX_ACTIVE_BORROWS} เล่ม`})
                  </option>
                );
              })}
            </select>
            {errors.studentId ? (
              <p className="field-error">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {errors.studentId}
              </p>
            ) : (
              <p className="hint">แสดงเฉพาะนักศึกษาที่มีโควตายืมเหลือ (นับรวมคำขอที่รออนุมัติ) · เลือกได้ {availableStudents.length} คน</p>
            )}
          </div>

          {selectedStudent ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/15 bg-primary-soft/60 px-3.5 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{selectedStudent.fullName}</p>
                <p className="mt-0.5 text-ink-muted">
                  {selectedStudent.department ?? "ไม่ระบุแผนกวิชา"} · ระดับชั้น {selectedStudent.level ?? "—"}
                </p>
              </div>
              <span className="badge bg-white text-primary">ใช้โควตาแล้ว {selectedStudent.inUseCount}/{MAX_ACTIVE_BORROWS} เล่ม</span>
            </div>
          ) : null}

          {/* เลือกหนังสือ */}
          <div>
            <label htmlFor="walkin-book" className="label">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                หนังสือที่ต้องการยืม
              </span>
            </label>
            <select
              id="walkin-book"
              name="bookId"
              value={bookId}
              onChange={(event) => {
                setBookId(event.target.value);
                setErrors((current) => ({ ...current, bookId: "" }));
              }}
              className={`select ${errors.bookId ? "border-red-300" : ""}`}
              aria-invalid={Boolean(errors.bookId)}
              disabled={books.length === 0}
            >
              <option value="">{books.length === 0 ? "— ไม่มีหนังสือที่พร้อมให้ยืม —" : "— เลือกหนังสือ (แสดงเฉพาะเล่มที่มีในคลัง) —"}</option>
              {books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.bookCode} · {book.title} (เหลือ {book.availableQty} เล่ม)
                </option>
              ))}
            </select>
            {errors.bookId ? (
              <p className="field-error">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {errors.bookId}
              </p>
            ) : (
              <p className="hint">รายการนี้แสดงเฉพาะหนังสือที่มีจำนวนคงเหลือมากกว่า 0 เล่ม</p>
            )}
          </div>

          {selectedBook ? (
            <div className="rounded-xl border border-line bg-canvas/70 p-3.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug text-ink">{selectedBook.title}</p>
                  <p className="mt-0.5 tabular-nums text-ink-muted">รหัสหนังสือ {selectedBook.bookCode}</p>
                </div>
                <span className="badge shrink-0 bg-status-green text-status-greenText">
                  เหลือ {selectedBook.availableQty} เล่ม
                </span>
              </div>
              <p className="mt-2 border-t border-line pt-2 leading-relaxed text-ink-muted">
                หลังบันทึกการยืม จำนวนคงเหลือจะเป็น{" "}
                <span className="font-semibold text-ink">{Math.max(0, selectedBook.availableQty - 1)} เล่ม</span>
              </p>
            </div>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 p-3.5 text-xs leading-relaxed text-sky-900">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            <div>
              <p>
                กำหนดคืนหนังสือ <span className="font-semibold">{dueDateLabel}</span> (ยืมได้ {LOAN_PERIOD_DAYS} วันนับจากวันนี้)
              </p>
              <p className="mt-1 flex items-start gap-1 text-sky-800/80">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                หากคืนเกินกำหนด มีค่าปรับวันละ {FINE_PER_DAY} บาทต่อเล่ม และนักศึกษายืมพร้อมกันได้สูงสุด {MAX_ACTIVE_BORROWS} เล่ม
              </p>
            </div>
          </div>

          {students.length === 0 || books.length === 0 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
              {books.length === 0
                ? "ขณะนี้ไม่มีหนังสือที่มีจำนวนคงเหลือในคลัง จึงยังไม่สามารถบันทึกการยืมใหม่ได้ กรุณารับคืนหนังสือหรือเพิ่มจำนวนเล่มก่อน"
                : "ยังไม่มีนักศึกษาในระบบ กรุณาเพิ่มข้อมูลนักศึกษาที่เมนู “ข้อมูลนักศึกษา” ก่อน"}
            </p>
          ) : null}
        </form>
      </Modal>
    </>
  );
}
