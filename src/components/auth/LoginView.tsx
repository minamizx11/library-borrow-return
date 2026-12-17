"use client";

import clsx from "clsx";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CreditCard,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  Loader2,
  LockKeyhole,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { COLLEGE_NAME, LIBRARY_NAME, ROLES } from "@/lib/constants";
import { readApiError } from "@/lib/http";

type Tab = "student" | "admin";

type LoginViewProps = {
  initialTab: Tab;
  nextPath: string;
};

const DEMO_STUDENTS = [
  { studentId: "6601000001", nationalId: "1103700012346", name: "นายธนกฤต สุขใจ", department: "เทคโนโลยีธุรกิจดิจิทัล" },
  { studentId: "6601000002", nationalId: "1509900123453", name: "นางสาวพิมพ์ชนก แก้วมณี", department: "การบัญชี" },
  { studentId: "6601000003", nationalId: "1200500234562", name: "นายอนันต์ ชูเกียรติ", department: "ช่างไฟฟ้ากำลัง" },
];

const DEMO_ADMIN = { username: "admin", password: "admin1234" };

const STUDENT_ALLOWED_NEXT = ["/books", "/my-borrows", "/profile"];

function resolveRedirect(role: string, defaultTarget: string, nextPath: string): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) return defaultTarget;
  if (role === ROLES.ADMIN) {
    return nextPath === "/admin" || nextPath.startsWith("/admin/") ? nextPath : defaultTarget;
  }
  const allowed = STUDENT_ALLOWED_NEXT.some((prefix) => nextPath === prefix || nextPath.startsWith(`${prefix}/`));
  return allowed ? nextPath : defaultTarget;
}

export function LoginView({ initialTab, nextPath }: LoginViewProps) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [studentForm, setStudentForm] = useState({ studentId: "", nationalId: "" });
  const [adminForm, setAdminForm] = useState({ username: "", password: "" });
  const [showNationalId, setShowNationalId] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  function switchTab(nextTab: Tab) {
    if (loading || nextTab === tab) return;
    setTab(nextTab);
    setFieldErrors({});
    setFormError("");
    // อัปเดต URL ให้ตรงกับแท็บ โดยไม่โหลดหน้าใหม่
    const url = new URL(window.location.href);
    if (nextTab === "admin") url.searchParams.set("tab", "admin");
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url.toString());
  }

  function clearFeedback() {
    if (formError) setFormError("");
    if (Object.keys(fieldErrors).length > 0) setFieldErrors({});
  }

  function fillStudentDemo(index: number) {
    const demo = DEMO_STUDENTS[index];
    setStudentForm({ studentId: demo.studentId, nationalId: demo.nationalId });
    setFieldErrors({});
    setFormError("");
  }

  function fillAdminDemo() {
    setAdminForm({ username: DEMO_ADMIN.username, password: DEMO_ADMIN.password });
    setFieldErrors({});
    setFormError("");
  }

  async function handleStudentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const errors: Record<string, string> = {};
    if (!/^\d{10}$/.test(studentForm.studentId)) {
      errors.studentId = "รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก";
    }
    if (!/^\d{13}$/.test(studentForm.nationalId)) {
      errors.nationalId = "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก";
    }
    setFieldErrors(errors);
    setFormError("");
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: ROLES.STUDENT, ...studentForm }),
      });

      if (!response.ok) {
        const message = await readApiError(response, "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setFormError(message);
        return;
      }

      const data = (await response.json()) as { role: string; redirectTo: string };
      window.location.assign(resolveRedirect(data.role, data.redirectTo, nextPath));
    } catch {
      setFormError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const errors: Record<string, string> = {};
    if (!adminForm.username.trim()) errors.username = "กรุณากรอกชื่อผู้ใช้";
    if (!adminForm.password) errors.password = "กรุณากรอกรหัสผ่าน";
    setFieldErrors(errors);
    setFormError("");
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: ROLES.ADMIN, username: adminForm.username.trim(), password: adminForm.password }),
      });

      if (!response.ok) {
        const message = await readApiError(response, "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setFormError(message);
        return;
      }

      const data = (await response.json()) as { role: string; redirectTo: string };
      window.location.assign(resolveRedirect(data.role, data.redirectTo, nextPath));
    } catch {
      setFormError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-canvas">
      {/* วงกลมประดับพื้นหลัง */}
      <div className="pointer-events-none absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-primary/5 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 top-10 h-80 w-80 rounded-full bg-accent/10 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1240px] items-stretch p-0 lg:p-6">
        <div className="grid w-full overflow-hidden bg-surface lg:grid-cols-[1.02fr_0.98fr] lg:rounded-[28px] lg:border lg:border-line lg:shadow-lift">
          {/* ------------------------------ แผงซ้าย: อัตลักษณ์วิทยาลัย ------------------------------ */}
          <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-primary via-[#651029] to-[#4A0819] px-6 py-7 text-white sm:px-10 lg:px-12 lg:py-11">
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[34px] border-white/[0.06]" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-accent/10 blur-2xl" aria-hidden="true" />
            <div className="pointer-events-none absolute right-10 top-1/2 hidden -translate-y-1/2 flex-col gap-2 opacity-[0.13] lg:flex" aria-hidden="true">
              <span className="h-36 w-5 rounded-full bg-white" />
              <span className="ml-7 h-36 w-5 rounded-full bg-accent" />
              <span className="h-36 w-5 rounded-full bg-white" />
            </div>

            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/10 shadow-inner backdrop-blur-sm">
                  <BookOpen className="h-6 w-6 text-accent" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-base font-semibold leading-tight sm:text-lg">{LIBRARY_NAME}</p>
                  <p className="mt-0.5 text-xs text-white/65">{COLLEGE_NAME} · อำเภอกันตัง จังหวัดตรัง</p>
                </div>
              </div>

              <div className="mt-8 lg:mt-14">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-accent">
                  <span className="h-px w-7 bg-accent" aria-hidden="true" />
                  ระบบยืม–คืนหนังสือออนไลน์
                </p>
                <h1 className="mt-4 font-display text-3xl font-semibold leading-[1.25] tracking-tight sm:text-4xl lg:text-[44px] lg:leading-[1.2]">
                  ความรู้อยู่ใกล้
                  <br />
                  แค่<span className="relative inline-block text-accent">ปลายนิ้ว
                    <span className="absolute -bottom-1 left-0 h-1 w-full rounded-full bg-accent/40" aria-hidden="true" />
                  </span>ของคุณ
                </h1>
                <p className="mt-5 max-w-md text-sm leading-relaxed text-white/75 sm:text-[15px]">
                  ค้นหาหนังสือจากคลังของวิทยาลัย ส่งคำขอยืม ติดตามกำหนดคืน
                  และรับหนังสือได้ที่เคาน์เตอร์ห้องสมุดในที่เดียว
                </p>
              </div>

              <ul className="mt-7 hidden space-y-3.5 text-sm text-white/85 lg:block">
                <li className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                    <Search className="h-4 w-4 text-accent" aria-hidden="true" />
                  </span>
                  ค้นหาหนังสือได้จากชื่อเรื่อง ผู้แต่ง รหัสหนังสือ และหมวดหมู่
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                    <CalendarCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />
                  </span>
                  ยืมได้นาน 7 วัน และตรวจสอบวันครบกำหนดได้ตลอดเวลา
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                    <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                  </span>
                  ข้อมูลส่วนบุคคลถูกปกป้องและซ่อนเลขบัตรประชาชนบางส่วน
                </li>
              </ul>
            </div>

            <div className="relative mt-8 hidden rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md lg:block">
              <div className="grid grid-cols-3 divide-x divide-white/15 text-center">
                <div className="px-2">
                  <p className="font-display text-2xl font-semibold text-accent">14+</p>
                  <p className="mt-0.5 text-xs text-white/70">ชื่อเรื่องในคลัง</p>
                </div>
                <div className="px-2">
                  <p className="font-display text-2xl font-semibold text-accent">7 วัน</p>
                  <p className="mt-0.5 text-xs text-white/70">ระยะเวลายืมมาตรฐาน</p>
                </div>
                <div className="px-2">
                  <p className="font-display text-2xl font-semibold text-accent">3 เล่ม</p>
                  <p className="mt-0.5 text-xs text-white/70">ยืมพร้อมกันสูงสุด</p>
                </div>
              </div>
            </div>
          </section>

          {/* ------------------------------ แผงขวา: ฟอร์มเข้าสู่ระบบ ------------------------------ */}
          <section className="flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-12 lg:py-11">
            <div className="mx-auto w-full max-w-[420px]">
              <div className="mb-7">
                <p className="eyebrow">เข้าสู่ระบบ</p>
                <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
                  ยินดีต้อนรับกลับมา
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  เลือกประเภทผู้ใช้งานแล้วกรอกข้อมูลเพื่อเข้าใช้บริการห้องสมุด
                </p>
              </div>

              {/* แท็บสลับประเภทผู้ใช้งาน */}
              <div
                role="tablist"
                aria-label="เลือกประเภทผู้ใช้งาน"
                className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-canvas p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "student"}
                  onClick={() => switchTab("student")}
                  className={clsx(
                    "flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all",
                    tab === "student"
                      ? "bg-primary text-white shadow-maroon"
                      : "text-ink-muted hover:bg-white hover:text-primary",
                  )}
                >
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  สำหรับนักศึกษา
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "admin"}
                  onClick={() => switchTab("admin")}
                  className={clsx(
                    "flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all",
                    tab === "admin"
                      ? "bg-primary text-white shadow-maroon"
                      : "text-ink-muted hover:bg-white hover:text-primary",
                  )}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  ผู้ดูแลระบบ
                </button>
              </div>

              {formError ? (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-relaxed text-red-800 animate-fade-in"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              ) : null}

              {tab === "student" ? (
                <form onSubmit={handleStudentSubmit} noValidate className="mt-6 space-y-4 animate-fade-in">
                  <div>
                    <label htmlFor="studentId" className="label">
                      รหัสนักศึกษา
                    </label>
                    <div className="relative">
                      <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                      <input
                        id="studentId"
                        name="studentId"
                        type="text"
                        inputMode="numeric"
                        autoComplete="username"
                        maxLength={10}
                        placeholder="เช่น 6601000001"
                        value={studentForm.studentId}
                        onChange={(event) => {
                          const value = event.target.value.replace(/\D/g, "").slice(0, 10);
                          setStudentForm((current) => ({ ...current, studentId: value }));
                          clearFeedback();
                        }}
                        aria-invalid={Boolean(fieldErrors.studentId)}
                        aria-describedby={fieldErrors.studentId ? "studentId-error" : "studentId-hint"}
                        className={clsx("input pl-10 tabular-nums tracking-wide", fieldErrors.studentId && "border-red-300 focus:border-red-400 focus:ring-red-100")}
                      />
                    </div>
                    {fieldErrors.studentId ? (
                      <p id="studentId-error" className="field-error">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {fieldErrors.studentId}
                      </p>
                    ) : (
                      <p id="studentId-hint" className="hint">ตัวเลข 10 หลัก ตามที่กำหนดในทะเบียนนักศึกษา</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="nationalId" className="label">
                      เลขบัตรประชาชน
                    </label>
                    <div className="relative">
                      <CreditCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                      <input
                        id="nationalId"
                        name="nationalId"
                        type={showNationalId ? "text" : "password"}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={13}
                        placeholder="ตัวเลข 13 หลัก"
                        value={studentForm.nationalId}
                        onChange={(event) => {
                          const value = event.target.value.replace(/\D/g, "").slice(0, 13);
                          setStudentForm((current) => ({ ...current, nationalId: value }));
                          clearFeedback();
                        }}
                        aria-invalid={Boolean(fieldErrors.nationalId)}
                        aria-describedby={fieldErrors.nationalId ? "nationalId-error" : "nationalId-hint"}
                        className={clsx("input px-10 tabular-nums tracking-[0.08em]", fieldErrors.nationalId && "border-red-300 focus:border-red-400 focus:ring-red-100")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNationalId((current) => !current)}
                        aria-label={showNationalId ? "ซ่อนเลขบัตรประชาชน" : "แสดงเลขบัตรประชาชน"}
                        title={showNationalId ? "ซ่อนเลขบัตรประชาชน" : "แสดงเลขบัตรประชาชน"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-muted transition hover:bg-primary-soft hover:text-primary"
                      >
                        {showNationalId ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                    {fieldErrors.nationalId ? (
                      <p id="nationalId-error" className="field-error">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {fieldErrors.nationalId}
                      </p>
                    ) : (
                      <p id="nationalId-hint" className="hint">
                        ตัวเลข 13 หลัก ไม่ต้องใส่ขีด (–) · ระบบจะไม่แสดงเลขเต็มบนหน้าเว็บ
                      </p>
                    )}
                  </div>

                  <button type="submit" disabled={loading} className="btn-primary h-12 w-full text-[15px]">
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        กำลังเข้าสู่ระบบ...
                      </>
                    ) : (
                      <>
                        เข้าสู่ระบบสำหรับนักศึกษา
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  {/* บัญชีทดลองสำหรับทดสอบระบบ */}
                  <div className="rounded-xl border border-dashed border-primary/25 bg-primary-soft/50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        บัญชีทดลองสำหรับนักศึกษา
                      </p>
                      <span className="text-[11px] text-ink-muted">คลิกเพื่อกรอกอัตโนมัติ</span>
                    </div>
                    <div className="mt-2.5 grid gap-1.5">
                      {DEMO_STUDENTS.map((demo, index) => (
                        <button
                          key={demo.studentId}
                          type="button"
                          onClick={() => fillStudentDemo(index)}
                          disabled={loading}
                          className="group flex items-center justify-between gap-3 rounded-lg border border-transparent bg-white/80 px-3 py-2 text-left transition hover:border-primary/20 hover:bg-white"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-ink">{demo.name}</span>
                            <span className="block truncate text-[11px] text-ink-muted">แผนกวิชา{demo.department}</span>
                          </span>
                          <span className="shrink-0 rounded-md bg-canvas px-2 py-1 text-[11px] font-semibold tabular-nums text-primary transition group-hover:bg-primary group-hover:text-white">
                            {demo.studentId}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleAdminSubmit} noValidate className="mt-6 space-y-4 animate-fade-in">
                  <div>
                    <label htmlFor="username" className="label">
                      ชื่อผู้ใช้ (Username)
                    </label>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                      <input
                        id="username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        maxLength={50}
                        placeholder="กรอกชื่อผู้ใช้ผู้ดูแลระบบ"
                        value={adminForm.username}
                        onChange={(event) => {
                          setAdminForm((current) => ({ ...current, username: event.target.value }));
                          clearFeedback();
                        }}
                        aria-invalid={Boolean(fieldErrors.username)}
                        aria-describedby={fieldErrors.username ? "username-error" : undefined}
                        className={clsx("input pl-10", fieldErrors.username && "border-red-300 focus:border-red-400 focus:ring-red-100")}
                      />
                    </div>
                    {fieldErrors.username ? (
                      <p id="username-error" className="field-error">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {fieldErrors.username}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="password" className="label">
                      รหัสผ่าน
                    </label>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                      <input
                        id="password"
                        name="password"
                        type={showAdminPassword ? "text" : "password"}
                        autoComplete="current-password"
                        maxLength={100}
                        placeholder="กรอกรหัสผ่าน"
                        value={adminForm.password}
                        onChange={(event) => {
                          setAdminForm((current) => ({ ...current, password: event.target.value }));
                          clearFeedback();
                        }}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? "password-error" : undefined}
                        className={clsx("input px-10", fieldErrors.password && "border-red-300 focus:border-red-400 focus:ring-red-100")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPassword((current) => !current)}
                        aria-label={showAdminPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                        title={showAdminPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-muted transition hover:bg-primary-soft hover:text-primary"
                      >
                        {showAdminPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                    {fieldErrors.password ? (
                      <p id="password-error" className="field-error">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {fieldErrors.password}
                      </p>
                    ) : null}
                  </div>

                  <button type="submit" disabled={loading} className="btn-primary h-12 w-full text-[15px]">
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        กำลังเข้าสู่ระบบ...
                      </>
                    ) : (
                      <>
                        เข้าสู่ระบบผู้ดูแลระบบ
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  <div className="rounded-xl border border-dashed border-primary/25 bg-primary-soft/50 p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          บัญชีทดลองสำหรับผู้ดูแลระบบ
                        </p>
                        <p className="mt-1.5 text-xs text-ink-muted">
                          ชื่อผู้ใช้ <span className="font-semibold text-ink">admin</span> · รหัสผ่าน{" "}
                          <span className="font-semibold text-ink">admin1234</span>
                        </p>
                      </div>
                      <button type="button" onClick={fillAdminDemo} disabled={loading} className="btn-secondary btn-sm shrink-0">
                        กรอกอัตโนมัติ
                      </button>
                    </div>
                  </div>

                  <p className="rounded-xl bg-canvas px-3.5 py-3 text-xs leading-relaxed text-ink-muted">
                    <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    เฉพาะผู้ดูแลระบบเท่านั้นที่เข้าถึงหน้าจัดการได้ หากนักศึกษาพยายามเข้าหน้าผู้ดูแลระบบ
                    ระบบจะนำกลับไปยังคลังหนังสือโดยอัตโนมัติ
                  </p>
                </form>
              )}

              <p className="mt-7 text-center text-xs leading-relaxed text-ink-muted">
                หากไม่สามารถเข้าสู่ระบบได้ กรุณาติดต่อเจ้าหน้าที่ห้องสมุดที่เคาน์เตอร์บริการ
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
