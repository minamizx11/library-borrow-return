"use client";

import {
  BookOpen,
  CalendarDays,
  CircleAlert,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  Info,
  Layers,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { FINE_PER_DAY, LOAN_DAYS, MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { digitsOnly } from "@/lib/mask";
import { useToast } from "./Toast";
import { ThemeControls } from "./ThemeControls";

type Tab = "student" | "admin";

interface LoginFormProps {
  nextPath: string;
  settings?: {
    borrowDays: number;
    maxBorrowBooks: number;
    finePerDay: number;
  };
  stats?: {
    totalTitles: number;
    totalCategories: number;
  };
  enableDemoLogin?: boolean;
  demoAccounts?: {
    student: Array<{ studentId: string; nationalId: string; label: string }>;
    admin: Array<{ username: string; password: string; label: string }>;
  };
}

function StatChip({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<any>;
}) {
  return (
    <div className="flex-1 rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
        <span className="text-xs font-medium text-white/70 leading-snug">{label}</span>
      </div>
      <div className="mt-1.5">
        <span className="text-lg font-bold tabular-nums text-white leading-none">{value}</span>
      </div>
    </div>
  );
}

export function LoginForm({ nextPath, settings, stats, enableDemoLogin, demoAccounts }: LoginFormProps) {
  const { toast } = useToast();

  const [tab, setTab] = useState<Tab>("student");

  const [studentId, setStudentId] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [showNationalId, setShowNationalId] = useState(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [showSecurityInfo, setShowSecurityInfo] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ใช้ค่าจากฐานข้อมูลจริง หากดึงไม่ได้ให้ fallback เป็นค่าคงที่จาก constants.ts
  const borrowDays = settings?.borrowDays ?? LOAN_DAYS;
  const maxBorrowBooks = settings?.maxBorrowBooks ?? MAX_ACTIVE_BORROWS;
  const finePerDay = settings?.finePerDay ?? FINE_PER_DAY;

  const BENEFITS = [
    {
      icon: CalendarDays,
      title: `ยืมได้นาน ${borrowDays} วัน`,
      description: "นับจากวันที่ผู้ดูแลระบบอนุมัติคำขอ",
    },
    {
      icon: BookOpen,
      title: `ยืมพร้อมกันสูงสุด ${maxBorrowBooks} เล่ม`,
      description: "นับรวมรายการที่อยู่ระหว่างรออนุมัติ",
    },
    {
      icon: Clock,
      title: `ค่าปรับ ${finePerDay} บาท/วัน`,
      description: "คิดเฉพาะวันที่คืนเกินกำหนดของหนังสือ",
    },
  ];

  function switchTab(next: Tab) {
    if (next === tab) return;
    setTab(next);
    setError(null);
    setShowNationalId(false);
  }

  function resolveRedirect(role: string): string {
    if (role === "admin") {
      return nextPath.startsWith("/admin") ? nextPath : "/admin/dashboard";
    }
    if (nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/admin")) {
      return nextPath;
    }
    return "/books";
  }

  function fillDemoAccount(role: Tab, credentials: { studentId?: string; nationalId?: string; username?: string; password?: string }) {
    setTab(role);
    setError(null);
    if (role === "student") {
      setStudentId(credentials.studentId ?? "");
      setNationalId(credentials.nationalId ?? "");
      handleStudentSubmit({ preventDefault: () => {} } as unknown as FormEvent<HTMLFormElement>);
    } else {
      setUsername(credentials.username ?? "");
      setPassword(credentials.password ?? "");
      handleAdminSubmit({ preventDefault: () => {} } as unknown as FormEvent<HTMLFormElement>);
    }
  }

  async function handleStudentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (!/^\d{10}$/.test(studentId)) {
      setError("กรุณากรอกรหัสนักศึกษาให้ครบ 10 หลัก (ตัวเลขเท่านั้น)");
      return;
    }
    if (!/^\d{13}$/.test(nationalId)) {
      setError("เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลักเท่านั้น");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "student", studentId, nationalId }),
      });
      const data = (await response.json()) as { error?: string; role?: string; redirectTo?: string };
      if (!response.ok) {
        setError(data.error ?? "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setSubmitting(false);
        return;
      }
      toast("เข้าสู่ระบบเรียบร้อยแล้ว ยินดีต้อนรับ", "success");
      // ใช้ Hard Navigation เพื่อให้แน่ใจว่าคุกกี้เซสชันใหม่ถูกส่งไปพร้อมคำขอถัดไปเต็มรูปแบบ
      // และไม่ค้างอยู่ในสถานะ "กำลังตรวจสอบข้อมูล..." จากการนำทางฝั่ง Client Router
      window.location.replace(resolveRedirect(data.role ?? "student"));
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
      setSubmitting(false);
    }
  }

  async function handleAdminSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (!username.trim()) {
      setError("กรุณากรอกชื่อผู้ใช้");
      return;
    }
    if (!password) {
      setError("กรุณากรอกรหัสผ่าน");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "admin", username: username.trim(), password }),
      });
      const data = (await response.json()) as { error?: string; role?: string; redirectTo?: string };
      if (!response.ok) {
        setError(data.error ?? "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setSubmitting(false);
        return;
      }
      toast("เข้าสู่ระบบผู้ดูแลระบบเรียบร้อยแล้ว", "success");
      window.location.replace(resolveRedirect(data.role ?? "admin"));
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-canvas px-0 md:px-5 md:py-4 lg:px-6">
      {/* พื้นหลังตกแต่งโทนเลือดหมู–ทองแบบบาง ๆ */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
        {/* Radial glows — จาง ๆ ไม่แย่งสายตา */}
        <div className="absolute top-[20%] left-[15%] w-72 h-72 rounded-full bg-primary/10 dark:bg-primary/20 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[20%] right-[15%] w-72 h-72 rounded-full bg-accent/10 dark:bg-accent/20 blur-[120px] pointer-events-none" />
        {/* Dot grid pattern — ลายตารางจุดบาง ๆ */}
        <div className="absolute inset-0 [background-image:radial-gradient(#c59b27_1px,transparent_1px)] [background-size:28px_28px] [background-opacity:0.06] dark:[background-opacity:0.04] pointer-events-none" />
      </div>

      <main className="relative z-10 grid w-full max-w-[1000px] animate-fade-up overflow-hidden bg-surface md:min-h-[calc(100dvh-32px)] md:max-h-[860px] md:rounded-2xl md:border md:border-white/80 md:shadow-lift md:backdrop-blur-xl md:grid-cols-[1.04fr_1fr]">
        {/* ฝั่งซ้าย: แบรนด์และข้อมูลห้องสมุด */}
        <section className="maroon-gradient relative overflow-hidden px-4 py-3 text-white md:p-8 lg:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-accent/40 via-white/10 to-transparent" />
            {/* แสงฟุ้งสีทองมุมล่างซ้าย */}
            <div className="absolute bottom-[-25%] left-[-10%] w-64 h-64 rounded-full bg-accent/20 dark:bg-accent/30 blur-[80px] pointer-events-none" />
            {/* ลาย dot pattern จาง ๆ บนพื้นหลังฝั่งซ้าย (นุ่มตา ไม่รบกวนการอ่าน) */}
            <div className="absolute inset-0 [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px] [background-opacity:0.03] dark:[background-opacity:0.02] pointer-events-none" />
          </div>

          <div className="relative flex h-full flex-col">
            <div className="flex items-center gap-2.5 md:gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-accent/60 md:h-11 md:w-11">
                <BookOpen className="h-4 w-4 text-accent md:h-5 md:w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0 leading-tight">
                <p className="font-display text-xs font-semibold tracking-[0.12em] text-accent md:text-sm md:tracking-[0.18em]">
                  KANTANG LIBRARY
                </p>
                <p className="truncate text-xs text-white/75 md:text-sm">วิทยาลัยการอาชีพกันตัง</p>
              </div>
            </div>

            <div className="hidden md:block md:mt-6 lg:mt-8">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/15">
                <MapPin className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                อำเภอกันตัง จังหวัดตรัง
              </p>
              <h1 className="mt-4 font-display text-2xl font-semibold leading-snug text-white md:text-3xl lg:text-[34px]">
                ห้องสมุด
                <br />
                วิทยาลัยการอาชีพกันตัง
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80 sm:text-[15px]">
                ระบบยืม–คืนหนังสือห้องสมุดออนไลน์ สำหรับนักศึกษาและผู้ดูแลระบบ
                ค้นหาหนังสือ ส่งคำขอยืม และติดตามกำหนดคืนได้ในที่เดียว
              </p>
            </div>

            <div className="mt-6 hidden rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-md md:block lg:p-4">
              <ul className="grid gap-2.5 lg:gap-3">
                {BENEFITS.map((item) => (
                  <li key={item.title} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-accent/30">
                      <item.icon className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="leading-snug">
                      <span className="block text-sm font-semibold text-white">{item.title}</span>
                      <span className="block text-xs leading-relaxed text-white/65">{item.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* สถิติคลังหนังสือ */}
            {stats && (
              <div className="mt-6 hidden md:flex gap-3">
                <StatChip label="รายการหนังสือทั้งหมด" value={stats.totalTitles} icon={BookOpen} />
                <StatChip label="หมวดหมู่หนังสือ" value={stats.totalCategories} icon={Layers} />
              </div>
            )}

            <p className="mt-auto hidden md:block text-xs leading-relaxed text-white/70 lg:mt-8 lg:block">
              <Clock className="inline h-3.5 w-3.5 mr-1.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              เปิดบริการจันทร์–ศุกร์ 08:30–16:30 น. (หยุดเสาร์–อาทิตย์และวันหยุดราชการ)
            </p>

            <p className="mt-6 hidden text-xs text-white/55 lg:mt-auto lg:block lg:pt-6">
              โครงงานระดับประกาศนียบัตรวิชาชีพชั้นสูง ชั้นปีที่ 2 (ปวส.2)
            </p>
          </div>
        </section>

        {/* ฝั่งขวา: ฟอร์มเข้าสู่ระบบ (Glass Card) */}
        <section className="glass relative flex flex-col justify-center px-4 py-4 sm:px-8 md:px-7 md:py-6 lg:px-10">

          <div className="absolute top-4 right-4 z-20">
            <ThemeControls variant="light" />
          </div>

          <div className="mx-auto w-full max-w-sm">
            <div className="hidden items-center gap-2 md:flex">
              <span className="h-1 w-7 rounded-full bg-accent" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-[0.16em] text-primary">KANTANG LIBRARY SYSTEM</span>
            </div>
            <h2 className="font-display text-xl font-semibold leading-snug text-ink md:mt-2 md:text-2xl">เข้าสู่ระบบ</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted md:mt-1 md:text-sm">เลือกประเภทผู้ใช้งาน แล้วกรอกข้อมูลเพื่อเข้าใช้งานระบบ</p>

            {/* แท็บนักศึกษา / ผู้ดูแลระบบ */}
            <div
              role="tablist"
              aria-label="ประเภทผู้ใช้งาน"
              className="mt-3 grid min-h-[52px] grid-cols-2 gap-1 rounded-lg border border-line/70 bg-primary-soft/70 p-1 md:mt-5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "student"}
                onClick={() => switchTab("student")}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold shadow-sm transition-all duration-200 ${
                  tab === "student"
                    ? "-translate-y-px bg-white text-primary shadow-soft"
                    : "bg-transparent text-ink-muted hover:bg-white/60 hover:text-primary"
                }`}
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                สำหรับนักศึกษา
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "admin"}
                onClick={() => switchTab("admin")}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold shadow-sm transition-all duration-200 ${
                  tab === "admin"
                    ? "-translate-y-px bg-white text-primary shadow-soft"
                    : "bg-transparent text-ink-muted hover:bg-white/60 hover:text-primary"
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                ผู้ดูแลระบบ
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2.5 rounded-lg border border-red-200 bg-status-red px-3.5 py-2.5 text-sm font-medium leading-relaxed text-status-redText"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            {tab === "student" ? (
              <form onSubmit={handleStudentSubmit} noValidate className="mt-3 space-y-3 md:mt-4 md:space-y-4">
                <div>
                  <label htmlFor="studentId" className="field-label">
                    รหัสนักศึกษา <span className="text-primary">*</span>
                  </label>
                  <div className="relative">
                    <IdCard
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                      aria-hidden="true"
                    />
                    <input
                      id="studentId"
                      name="studentId"
                      type="text"
                      inputMode="numeric"
                      autoComplete="username"
                      maxLength={10}
                      value={studentId}
                      onChange={(event) => setStudentId(digitsOnly(event.target.value).slice(0, 10))}
                      placeholder="ตัวเลข 10 หลัก"
                      className="field-input pl-11 tabular-nums tracking-wide"
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="nationalId" className="field-label">
                    เลขบัตรประชาชน (13 หลัก) <span className="text-primary">*</span>
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                      aria-hidden="true"
                    />
                    <input
                      id="nationalId"
                      name="nationalId"
                      type={showNationalId ? "text" : "password"}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={13}
                      value={nationalId}
                      onChange={(event) => setNationalId(digitsOnly(event.target.value).slice(0, 13))}
                      placeholder="ตัวเลข 13 หลัก"
                      className="field-input pl-11 pr-11 tabular-nums tracking-[0.08em]"
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNationalId((prev) => !prev)}
                      aria-label={showNationalId ? "ซ่อนเลขบัตรประชาชน" : "แสดงเลขบัตรประชาชน"}
                      title={showNationalId ? "ซ่อนเลขบัตรประชาชน" : "แสดงเลขบัตรประชาชน"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-ink-muted transition hover:bg-primary-soft hover:text-primary"
                      disabled={submitting}
                    >
                      {showNationalId ? (
                        <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-ink-muted">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    ระบบจะปกปิดเลขบัตรประชาชนของท่านเป็น x-xxxx-xxxxx-xx-x ในทุกหน้าจอแสดงผล
                  </p>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                  )}
                  {submitting ? "กำลังตรวจสอบข้อมูล..." : "เข้าสู่ระบบสำหรับนักศึกษา"}
                </button>

                <p className="text-center text-xs leading-relaxed text-ink-muted">
                  หากไม่สามารถเข้าสู่ระบบได้ กรุณาติดต่อเจ้าหน้าที่ห้องสมุด
                  <br />
                  เพื่อตรวจสอบข้อมูลรหัสนักศึกษาและเลขบัตรประชาชน
                </p>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} noValidate className="mt-3 space-y-3 md:mt-4 md:space-y-4">
                <div>
                  <label htmlFor="username" className="field-label">
                    ชื่อผู้ใช้ (Username) <span className="text-primary">*</span>
                  </label>
                  <div className="relative">
                    <UserRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                      aria-hidden="true"
                    />
                    <input
                      id="username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      maxLength={50}
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="กรอกชื่อผู้ใช้ผู้ดูแลระบบ"
                      className="field-input pl-11"
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="field-label">
                    รหัสผ่าน (Password) <span className="text-primary">*</span>
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                      aria-hidden="true"
                    />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      maxLength={100}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="กรอกรหัสผ่าน"
                      className="field-input pl-11 pr-11"
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-ink-muted transition hover:bg-primary-soft hover:text-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  {submitting ? "กำลังตรวจสอบข้อมูล..." : "เข้าสู่ระบบผู้ดูแลระบบ"}
                </button>

                <p className="flex items-center justify-center gap-1.5 text-center text-xs leading-relaxed text-ink-muted">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  สำหรับเจ้าหน้าที่ห้องสมุดและผู้ดูแลระบบเท่านั้น
                </p>
              </form>
            )}

            {/* สลับบัญชีทดสอบด่วน (เฉพาะโหมดพัฒนา) */}
            {enableDemoLogin && demoAccounts && (
              <div className="mt-5 rounded-xl border border-line/60 bg-primary-soft/50 p-3 md:mt-6 md:p-4">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-xs font-semibold text-ink">สลับบัญชีทดสอบด่วน</h3>
                  <span className="h-5 w-5 shrink-0 rounded-full border border-line bg-surface px-2 text-[10px] font-semibold text-ink-muted">
                    DEV
                  </span>
                </div>
                <p className="text-[10px] text-ink-muted leading-relaxed mb-3">
                  สำหรับทดสอบในเครื่องพัฒนา กดแล้วจะสลับแท็บ กรอกข้อมูล และเข้าสู่ระบบให้อัตโนมัติ
                </p>

                {/* นักศึกษา */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-semibold text-ink-muted">นักศึกษา</span>
                </div>
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {demoAccounts.student.map((acc) => (
                    <button
                      key={acc.studentId}
                      type="button"
                      onClick={() => fillDemoAccount("student", acc)}
                      aria-label={acc.label}
                      title={acc.label}
                      className="min-h-[36px] rounded-lg border border-line/70 bg-surface px-2.5 py-2 text-[11px] font-medium text-ink transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30"
                    >
                      {acc.studentId}
                    </button>
                  ))}
                </div>

                {/* ผู้ดูแลระบบ */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-semibold text-ink-muted">ผู้ดูแลระบบ</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {demoAccounts.admin.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => fillDemoAccount("admin", acc)}
                      aria-label={acc.label}
                      title={acc.label}
                      className="min-h-[36px] rounded-lg border border-line/70 bg-surface px-2.5 py-2 text-[11px] font-medium text-ink transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30"
                    >
                      {acc.username}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-line/80 pt-3 text-xs text-ink-muted md:mt-6 md:pt-4">
              <span className="inline-flex items-center gap-1.5 leading-relaxed cursor-default select-none">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                เซสชันถูกเข้ารหัสและเก็บในคุกกี้แบบ HttpOnly
              </span>
              <button
                type="button"
                onClick={() => setShowSecurityInfo((prev) => !prev)}
                aria-expanded={showSecurityInfo}
                className="inline-flex items-center gap-1.5 rounded-md p-1.5 text-ink-muted transition hover:bg-primary-soft hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {showSecurityInfo ? "ย่อ" : "รายละเอียด"}
              </button>
              {showSecurityInfo && (
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  เซสชันถูกเข้ารหัสและเก็บในคุกกี้แบบ HttpOnly เข้าถึงได้เฉพาะฝั่งเซิร์ฟเวอร์ ป้องกันการขโมยข้อมูลผ่านสคริปต์บนเบราว์เซอร์
                </p>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
