"use client";

import clsx from "clsx";
import {
  Ban,
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { DEPARTMENTS, LEVELS, MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { formatNumber, formatThaiDate } from "@/lib/date";
import { digitsOnly, getInitials } from "@/lib/mask";
import type { StudentDTO } from "@/lib/serializers";

type StudentForm = {
  studentId: string;
  nationalId: string;
  fullName: string;
  department: string;
  level: string;
};

const EMPTY_FORM: StudentForm = {
  studentId: "",
  nationalId: "",
  fullName: "",
  department: DEPARTMENTS[0],
  level: LEVELS[1],
};

type ConfirmState =
  | { type: "delete"; student: StudentDTO }
  | { type: "toggle"; student: StudentDTO }
  | null;

type ImportSkippedRow = {
  row: number;
  studentId: string;
  fullName: string;
  reason: string;
};

type ImportResult = {
  message: string;
  totalRows: number;
  imported: number;
  skipped: ImportSkippedRow[];
};

/** หน้าจัดการข้อมูลนักศึกษา — เพิ่ม / แก้ไข / ลบ / ระงับการใช้งาน (ใช้ตรวจสอบตอนล็อกอิน) */
export function StudentsManager({
  students,
  initialQuery = "",
}: {
  students: StudentDTO[];
  initialQuery?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [query, setQuery] = useState(initialQuery);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentDTO | null>(null);
  const [form, setForm] = useState<StudentForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importCsv, setImportCsv] = useState("");
  const [importFileName, setImportFileName] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return students;
    return students.filter((student) =>
      [student.fullName, student.studentId ?? "", student.department ?? "", student.level ?? ""].some((value) =>
        value.toLowerCase().includes(keyword)
      )
    );
  }, [students, query]);

  const activeStudents = students.filter((student) => student.isActive).length;
  const suspendedStudents = students.length - activeStudents;

  function updateField<K extends keyof StudentForm>(key: K, value: StudentForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(student: StudentDTO) {
    setEditing(student);
    setForm({
      studentId: student.studentId ?? "",
      nationalId: "",
      fullName: student.fullName,
      department: student.department ?? DEPARTMENTS[0],
      level: student.level ?? LEVELS[1],
    });
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (formBusy) return;
    setFormOpen(false);
  }

  function openImport() {
    setImportCsv("");
    setImportFileName("");
    setImportError(null);
    setImportResult(null);
    setImportBusy(false);
    setImportOpen(true);
  }

  function closeImport() {
    if (importBusy) return;
    setImportOpen(false);
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImportError(null);
    setImportResult(null);
    if (file.size > 1024 * 1024) {
      setImportFileName("");
      setImportCsv("");
      setImportError("ไฟล์ CSV มีขนาดใหญ่เกินไป (รองรับไม่เกิน 1 MB)");
      return;
    }
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setImportFileName("");
      setImportCsv("");
      setImportError("กรุณาเลือกไฟล์นามสกุล .csv เท่านั้น");
      return;
    }
    try {
      const text = await file.text();
      setImportFileName(file.name);
      setImportCsv(text);
    } catch {
      setImportError("ไม่สามารถอ่านไฟล์ได้ กรุณาลองเลือกไฟล์อีกครั้ง");
    }
  }

  function downloadImportTemplate() {
    const rows = [
      ["student_id", "national_id", "full_name", "department", "level"],
      ["6601100099", "1234567890123", "นายตัวอย่าง ใจดี", DEPARTMENTS[0], LEVELS[1]],
    ];
    const csv =
      "\uFEFF" +
      rows
        .map((row) =>
          row
            .map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell))
            .join(","),
        )
        .join("\r\n") +
      "\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "kantang-students-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleImportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (importBusy) return;
    setImportError(null);
    setImportResult(null);
    if (!importCsv.trim()) {
      setImportError("กรุณาเลือกไฟล์ CSV ที่มีข้อมูลนักศึกษาก่อนนำเข้า");
      return;
    }
    setImportBusy(true);
    try {
      const response = await fetch("/api/admin/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: importCsv }),
      });
      const data = (await response.json()) as Partial<ImportResult> & { error?: string };
      if (!response.ok) {
        setImportError(data.error ?? "นำเข้าข้อมูลนักศึกษาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      const result: ImportResult = {
        message: data.message ?? "ดำเนินการนำเข้าเรียบร้อยแล้ว",
        totalRows: data.totalRows ?? 0,
        imported: data.imported ?? 0,
        skipped: data.skipped ?? [],
      };
      setImportResult(result);
      toast(result.message, result.imported > 0 ? "success" : "warning");
      if (result.imported > 0) router.refresh();
    } catch {
      setImportError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setImportBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formBusy) return;
    setFormError(null);

    if (!/^\d{10}$/.test(form.studentId)) {
      setFormError("รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก");
      return;
    }
    if (!editing && !/^\d{13}$/.test(form.nationalId)) {
      setFormError("เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก");
      return;
    }
    if (editing && form.nationalId !== "" && !/^\d{13}$/.test(form.nationalId)) {
      setFormError("เลขบัตรประชาชนใหม่ต้องเป็นตัวเลข 13 หลัก (หรือเว้นว่างหากไม่ต้องการเปลี่ยน)");
      return;
    }
    if (!form.fullName.trim()) {
      setFormError("กรุณากรอกชื่อ–สกุลนักศึกษา");
      return;
    }

    const payload: Record<string, string> = {
      studentId: form.studentId,
      fullName: form.fullName.trim(),
      department: form.department,
      level: form.level,
    };
    if (!editing || form.nationalId !== "") {
      payload.nationalId = form.nationalId;
    }

    setFormBusy(true);
    try {
      const response = await fetch(editing ? `/api/admin/students/${editing.id}` : "/api/admin/students", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setFormError(data.error ?? "บันทึกข้อมูลนักศึกษาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      toast(data.message ?? "บันทึกข้อมูลนักศึกษาเรียบร้อยแล้ว", "success");
      setFormOpen(false);
      router.refresh();
    } catch {
      setFormError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setFormBusy(false);
    }
  }

  async function handleConfirm() {
    if (!confirm || confirmBusy) return;
    const { type, student } = confirm;
    setConfirmBusy(true);
    try {
      const response =
        type === "delete"
          ? await fetch(`/api/admin/students/${student.id}`, { method: "DELETE" })
          : await fetch(`/api/admin/students/${student.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ isActive: !student.isActive }),
            });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast(data.error ?? "ดำเนินการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
        setConfirm(null);
        router.refresh();
        return;
      }
      toast(data.message ?? "ดำเนินการเรียบร้อยแล้ว", "success");
      setConfirm(null);
      router.refresh();
    } catch {
      toast("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    } finally {
      setConfirmBusy(false);
    }
  }

  const confirmConfig =
    confirm?.type === "delete"
      ? {
          title: "ยืนยันการลบข้อมูลนักศึกษา?",
          confirmLabel: "ลบข้อมูลนักศึกษา",
          variant: "danger" as const,
        }
      : confirm?.type === "toggle"
        ? confirm.student.isActive
          ? {
              title: "ระงับการใช้งานบัญชีนักศึกษา?",
              confirmLabel: "ระงับการใช้งาน",
              variant: "warning" as const,
            }
          : {
              title: "เปิดใช้งานบัญชีนักศึกษาอีกครั้ง?",
              confirmLabel: "เปิดใช้งานบัญชี",
              variant: "success" as const,
            }
        : null;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">จัดการข้อมูลนักศึกษา</h1>
          <p className="page-subtitle">
            เพิ่ม แก้ไข ลบ รายชื่อนักศึกษาสำหรับใช้ตรวจสอบตอนเข้าสู่ระบบด้วยรหัสนักศึกษาและเลขบัตรประชาชน
          </p>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
          <button type="button" onClick={openImport} className="btn-outline w-full sm:w-auto">
            <Upload className="h-4 w-4" aria-hidden="true" />
            นำเข้า CSV
          </button>
          <button type="button" onClick={openCreate} className="btn-primary w-full sm:w-auto">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            เพิ่มนักศึกษา
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">นักศึกษาทั้งหมด</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">{formatNumber(students.length)} คน</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">บัญชีใช้งานปกติ</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-status-greenText">{formatNumber(activeStudents)} คน</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">บัญชีถูกระงับ</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-status-redText">{formatNumber(suspendedStudents)} คน</p>
        </div>
      </section>

      <section className="card p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหาชื่อ–สกุล รหัสนักศึกษา หรือแผนกวิชา..."
            aria-label="ค้นหานักศึกษา"
            className="field-input pl-11"
          />
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title={students.length === 0 ? "ยังไม่มีรายชื่อนักศึกษาในระบบ" : "ไม่พบนักศึกษาตามคำค้นหา"}
          description={
            students.length === 0
              ? "เพิ่มรายชื่อนักศึกษาเพื่อให้นักศึกษาสามารถเข้าสู่ระบบด้วยรหัสนักศึกษาและเลขบัตรประชาชนได้"
              : "ลองค้นหาด้วยชื่อหรือรหัสนักศึกษาอื่น"
          }
          action={
            students.length === 0 ? (
              <button type="button" onClick={openCreate} className="btn-primary">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                เพิ่มนักศึกษาคนแรก
              </button>
            ) : (
              <button type="button" onClick={() => setQuery("")} className="btn-outline">
                ล้างคำค้นหา
              </button>
            )
          }
        />
      ) : (
        <>
          {/* ตารางสำหรับจอคอมพิวเตอร์ */}
          <section className="card hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left">
                <thead>
                  <tr className="bg-canvas/80 text-xs font-semibold text-ink-muted">
                    <th scope="col" className="px-4 py-3 font-semibold">นักศึกษา</th>
                    <th scope="col" className="px-4 py-3 font-semibold">แผนกวิชา</th>
                    <th scope="col" className="px-4 py-3 font-semibold">ระดับชั้น</th>
                    <th scope="col" className="px-4 py-3 font-semibold">เลขบัตรประชาชน (ปกปิด)</th>
                    <th scope="col" className="px-4 py-3 font-semibold">สถานะ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70 text-sm">
                  {filtered.map((student) => (
                    <tr key={student.id} className="align-middle transition hover:bg-canvas/50">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary ring-1 ring-primary/10"
                          >
                            {getInitials(student.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold leading-snug text-ink">{student.fullName}</p>
                            <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
                              รหัส {student.studentId ?? "-"} · ยืม/ขอค้าง {student.activeCount}/{MAX_ACTIVE_BORROWS} เล่ม
                            </p>
                            <p className="mt-0.5 text-[11px] text-ink-faint">
                              ประวัติยืม–คืน {formatNumber(student.borrowCount)} รายการ · สร้างบัญชี{" "}
                              {formatThaiDate(student.createdAt)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[190px] px-4 py-3.5 text-sm text-ink">{student.department ?? "-"}</td>
                      <td className="px-4 py-3.5 text-sm text-ink">{student.level ?? "-"}</td>
                      <td className="px-4 py-3.5">
                        <span className="font-mono text-xs tracking-wide text-ink-muted">
                          {student.nationalIdMasked ?? "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={clsx(
                            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-none",
                            student.isActive
                              ? "bg-status-green text-status-greenText"
                              : "bg-status-red text-status-redText"
                          )}
                        >
                          <span
                            className={clsx(
                              "h-1.5 w-1.5 rounded-full",
                              student.isActive ? "bg-[#16A34A]" : "bg-[#DC2626]"
                            )}
                            aria-hidden="true"
                          />
                          {student.isActive ? "ใช้งานปกติ" : "ถูกระงับ"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEdit(student)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirm({ type: "toggle", student })}
                            className={clsx(
                              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                              student.isActive
                                ? "border border-amber-200 bg-status-amber text-status-amberText hover:bg-amber-200/70"
                                : "border border-emerald-200 bg-status-green text-status-greenText hover:bg-emerald-200/70"
                            )}
                          >
                            {student.isActive ? (
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {student.isActive ? "ระงับ" : "เปิดใช้งาน"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirm({ type: "delete", student })}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-status-red px-2.5 py-1.5 text-xs font-semibold text-status-redText transition hover:bg-red-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ลบ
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
          <section className="grid gap-3 sm:grid-cols-2 lg:hidden" aria-label="รายชื่อนักศึกษา">
            {filtered.map((student) => (
              <article key={student.id} className="card p-4">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary ring-1 ring-primary/10"
                  >
                    {getInitials(student.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold leading-snug text-ink">{student.fullName}</p>
                      <span
                        className={clsx(
                          "shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold leading-tight",
                          student.isActive
                            ? "bg-status-green text-status-greenText"
                            : "bg-status-red text-status-redText"
                        )}
                      >
                        {student.isActive ? "ใช้งานปกติ" : "ถูกระงับ"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs tabular-nums text-ink-muted">รหัส {student.studentId ?? "-"}</p>
                  </div>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-canvas/80 px-3.5 py-2.5 text-xs">
                  <div>
                    <dt className="text-ink-muted">แผนกวิชา</dt>
                    <dd className="mt-0.5 font-medium text-ink">{student.department ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">ระดับชั้น</dt>
                    <dd className="mt-0.5 font-medium text-ink">{student.level ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">เลขบัตรประชาชน</dt>
                    <dd className="mt-0.5 font-mono tracking-wide text-ink">{student.nationalIdMasked ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">ยืม/ขอค้าง</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-ink">
                      {student.activeCount}/{MAX_ACTIVE_BORROWS} เล่ม
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(student)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2.5 py-2 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: "toggle", student })}
                    className={clsx(
                      "inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition",
                      student.isActive
                        ? "border-amber-200 bg-status-amber text-status-amberText"
                        : "border-emerald-200 bg-status-green text-status-greenText"
                    )}
                  >
                    {student.isActive ? (
                      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {student.isActive ? "ระงับ" : "เปิดใช้งาน"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: "delete", student })}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-status-red px-3 py-2 text-xs font-semibold text-status-redText transition hover:bg-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ลบ
                  </button>
                </div>
              </article>
            ))}
          </section>
        </>
      )}

      {/* Modal นำเข้ารายชื่อนักศึกษาแบบกลุ่มจาก CSV */}
      <Modal
        open={importOpen}
        title="นำเข้ารายชื่อนักศึกษาจากไฟล์ CSV"
        description="รองรับไฟล์ .csv (UTF-8) คอลัมน์ student_id, national_id, full_name, department, level — ระบบตรวจข้อมูลซ้ำกับฐานข้อมูลก่อนบันทึกทุกแถว"
        onClose={closeImport}
        busy={importBusy}
        size="lg"
      >
        <form onSubmit={handleImportSubmit} noValidate className="space-y-4">
          {importError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-status-red px-3.5 py-3 text-sm font-medium leading-relaxed text-status-redText"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{importError}</span>
            </div>
          ) : null}

          <div className="rounded-lg bg-canvas px-3.5 py-3 text-xs leading-relaxed text-ink-muted">
            <p className="font-semibold text-ink">รูปแบบคอลัมน์ที่ต้องมี (แถวแรกเป็นหัวตาราง)</p>
            <p className="mt-1 font-mono text-[11px] text-ink">
              student_id,national_id,full_name,department,level
            </p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
              <li>
                student_id = รหัสนักศึกษา 10 หลัก · national_id = เลขบัตรประชาชน 13 หลัก (ระบบจะไม่แสดงเลขเต็มอีก)
              </li>
              <li>department ต้องเป็นแผนกวิชาในระบบ เช่น {DEPARTMENTS[0]} · level ต้องเป็น {LEVELS.join(" หรือ ")}</li>
              <li>แถวที่ข้อมูลซ้ำหรือไม่ถูกต้องจะถูกข้ามและรายงานเหตุผลให้ทราบ (ไม่เกิน 1,000 แถว/ครั้ง)</li>
            </ul>
            <button
              type="button"
              onClick={downloadImportTemplate}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-primary transition hover:underline"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              ดาวน์โหลดไฟล์ตัวอย่าง CSV
            </button>
          </div>

          <div>
            <label htmlFor="students-import-file" className="field-label">
              เลือกไฟล์ CSV <span className="text-primary">*</span>
            </label>
            <input
              id="students-import-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportFile}
              disabled={importBusy}
              className="block w-full cursor-pointer rounded-lg border border-line bg-surface text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-l-lg file:border-0 file:bg-primary-soft file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-primary hover:file:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
            />
            {importFileName ? (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-status-greenText">
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                เลือกไฟล์แล้ว: {importFileName}
              </p>
            ) : (
              <p className="hint">ไฟล์ต้องไม่เกิน 1 MB และบันทึกด้วยการเข้ารหัส UTF-8</p>
            )}
          </div>

          {importResult ? (
            <div
              className={clsx(
                "rounded-lg px-3.5 py-3 text-xs leading-relaxed",
                importResult.imported > 0
                  ? "bg-status-green text-status-greenText"
                  : "bg-status-amber text-status-amberText"
              )}
            >
              <p className="font-semibold">{importResult.message}</p>
              <p className="mt-1">
                ทั้งหมด {formatNumber(importResult.totalRows)} แถว · นำเข้าสำเร็จ{" "}
                <span className="font-bold tabular-nums">{formatNumber(importResult.imported)}</span> คน · ข้าม{" "}
                <span className="font-bold tabular-nums">{formatNumber(importResult.skipped.length)}</span> รายการ
              </p>
              {importResult.skipped.length > 0 ? (
                <div className="mt-2 max-h-40 overflow-y-auto rounded-md bg-surface/80 p-2 text-ink">
                  <ul className="space-y-1">
                    {importResult.skipped.map((row, index) => (
                      <li key={`${row.row}-${index}`} className="text-[11px] leading-relaxed">
                        <span className="font-semibold">แถวที่ {row.row}</span>{" "}
                        {row.studentId ? `(${row.studentId})` : ""} {row.fullName ? `— ${row.fullName}` : ""}:{" "}
                        {row.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={closeImport} disabled={importBusy} className="btn-outline">
              ปิด
            </button>
            <button type="submit" disabled={importBusy || !importCsv.trim()} className="btn-primary">
              {importBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              {importBusy ? "กำลังนำเข้าข้อมูล..." : "เริ่มนำเข้าข้อมูล"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal เพิ่ม/แก้ไขนักศึกษา */}
      <Modal
        open={formOpen}
        title={editing ? "แก้ไขข้อมูลนักศึกษา" : "เพิ่มรายชื่อนักศึกษา"}
        description={
          editing
            ? `แก้ไขข้อมูลของ “${editing.fullName}” — เลขบัตรประชาชนเดิมจะไม่ถูกแสดงบนหน้าจอเพื่อความปลอดภัย`
            : "ข้อมูลนี้ใช้สำหรับตรวจสอบตอนนักศึกษาเข้าสู่ระบบด้วยรหัสนักศึกษา + เลขบัตรประชาชน 13 หลัก"
        }
        onClose={closeForm}
        busy={formBusy}
        size="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-status-red px-3.5 py-3 text-sm font-medium leading-relaxed text-status-redText"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="student-id" className="field-label">
                รหัสนักศึกษา (10 หลัก) <span className="text-primary">*</span>
              </label>
              <input
                id="student-id"
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={form.studentId}
                onChange={(event) => updateField("studentId", digitsOnly(event.target.value).slice(0, 10))}
                placeholder="เช่น 6601100004"
                className="field-input tabular-nums tracking-wide"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="student-citizen-id" className="field-label">
                เลขบัตรประชาชน (13 หลัก){" "}
                {editing ? (
                  <span className="font-normal text-ink-muted">— เว้นว่างหากไม่เปลี่ยนแปลง</span>
                ) : (
                  <span className="text-primary">*</span>
                )}
              </label>
              <input
                id="student-citizen-id"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={13}
                value={form.nationalId}
                onChange={(event) => updateField("nationalId", digitsOnly(event.target.value).slice(0, 13))}
                placeholder={editing ? "กรอกใหม่เฉพาะเมื่อต้องการเปลี่ยน" : "ตัวเลข 13 หลัก"}
                className="field-input tabular-nums tracking-[0.08em]"
                disabled={formBusy}
              />
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                ระบบจัดเก็บเพื่อใช้ตรวจสอบตอนล็อกอิน และจะแสดงผลแบบปกปิดเป็น x-xxxx-xxxxx-xx-x เท่านั้น
              </p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="student-fullname" className="field-label">
                ชื่อ–สกุล <span className="text-primary">*</span>
              </label>
              <input
                id="student-fullname"
                type="text"
                maxLength={150}
                value={form.fullName}
                onChange={(event) => updateField("fullName", event.target.value)}
                placeholder="เช่น นายสมชาย ใจดี"
                className="field-input"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="student-department" className="field-label">
                แผนกวิชา <span className="text-primary">*</span>
              </label>
              <select
                id="student-department"
                value={form.department}
                onChange={(event) => updateField("department", event.target.value)}
                className="field-input"
                disabled={formBusy}
              >
                {DEPARTMENTS.map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="student-level" className="field-label">
                ระดับชั้น <span className="text-primary">*</span>
              </label>
              <select
                id="student-level"
                value={form.level}
                onChange={(event) => updateField("level", event.target.value)}
                className="field-input"
                disabled={formBusy}
              >
                {LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={closeForm} disabled={formBusy} className="btn-outline">
              ยกเลิก
            </button>
            <button type="submit" disabled={formBusy} className="btn-primary">
              {formBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              {formBusy ? "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "เพิ่มนักศึกษา"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog ลบ / ระงับ / เปิดใช้งาน */}
      <ConfirmDialog
        open={confirm !== null}
        title={confirmConfig?.title ?? ""}
        confirmLabel={confirmConfig?.confirmLabel}
        variant={confirmConfig?.variant ?? "primary"}
        loading={confirmBusy}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!confirmBusy) setConfirm(null);
        }}
        description={
          confirm ? (
            confirm.type === "delete" ? (
              <>
                <p>
                  ต้องการลบข้อมูลนักศึกษา <span className="font-semibold text-ink">{confirm.student.fullName}</span>{" "}
                  (รหัส <span className="tabular-nums">{confirm.student.studentId}</span>) ออกจากระบบใช่หรือไม่
                </p>
                <p className="mt-2 rounded-lg bg-status-red px-3 py-2.5 text-xs leading-relaxed text-status-redText">
                  นักศึกษาจะไม่สามารถเข้าสู่ระบบได้อีก การลบไม่สามารถย้อนกลับได้
                  และระบบจะไม่อนุญาตให้ลบนักศึกษาที่มีประวัติการยืม–คืนในระบบ
                  {confirm.student.borrowCount > 0
                    ? ` (รายนี้มีประวัติ ${formatNumber(confirm.student.borrowCount)} รายการ — แนะนำให้ใช้การระงับการใช้งานแทน)`
                    : ""}
                </p>
              </>
            ) : confirm.student.isActive ? (
              <>
                <p>
                  ต้องการระงับการใช้งานบัญชีของ{" "}
                  <span className="font-semibold text-ink">{confirm.student.fullName}</span> ใช่หรือไม่
                </p>
                <p className="mt-2 rounded-lg bg-status-amber px-3 py-2.5 text-xs leading-relaxed text-status-amberText">
                  นักศึกษารายนี้จะไม่สามารถเข้าสู่ระบบได้จนกว่าจะเปิดใช้งานบัญชีอีกครั้ง โดยประวัติการยืม–คืนยังคงอยู่ครบถ้วน
                </p>
              </>
            ) : (
              <>
                <p>
                  ต้องการเปิดใช้งานบัญชีของ{" "}
                  <span className="font-semibold text-ink">{confirm.student.fullName}</span> อีกครั้งใช่หรือไม่
                </p>
                <p className="mt-2 rounded-lg bg-status-green px-3 py-2.5 text-xs leading-relaxed text-status-greenText">
                  หลังจากเปิดใช้งาน นักศึกษาจะสามารถเข้าสู่ระบบด้วยรหัสนักศึกษาและเลขบัตรประชาชนได้ตามปกติ
                </p>
              </>
            )
          ) : null
        }
      />
    </div>
  );
}
