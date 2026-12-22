import {
  BadgeCheck,
  Building2,
  CalendarDays,
  GraduationCap,
  Hash,
  IdCard,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";
import { DigitalLibraryCard } from "@/components/student/DigitalLibraryCard";
import { getCurrentUser } from "@/lib/auth";
import { MAX_ACTIVE_BORROWS, LOAN_DAYS, ROLE_LABEL } from "@/lib/constants";
import { formatThaiDateLong } from "@/lib/date";
import { getInitials, maskNationalId } from "@/lib/mask";

export const metadata: Metadata = {
  title: "ข้อมูลส่วนตัว",
};

/** หน้าข้อมูลส่วนตัวนักศึกษา — แสดงเลขบัตรประชาชนแบบปกปิดและปุ่มออกจากระบบ */
export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const isAdmin = user.role === "admin";
  const maskedNationalId = maskNationalId(user.nationalId);

  const infoRows = isAdmin
    ? [
        { icon: UserRound, label: "ชื่อ–สกุล / ชื่อที่แสดง", value: user.fullName },
        { icon: Hash, label: "ชื่อผู้ใช้ (Username)", value: user.username ?? "-" },
        { icon: Building2, label: "ฝ่าย / งาน", value: user.department ?? "-" },
        { icon: ShieldCheck, label: "สิทธิ์การใช้งาน", value: ROLE_LABEL[user.role] ?? user.role },
        { icon: CalendarDays, label: "วันที่สร้างบัญชี", value: formatThaiDateLong(user.createdAt) },
      ]
    : [
        { icon: UserRound, label: "ชื่อ–สกุล", value: user.fullName },
        { icon: Hash, label: "รหัสนักศึกษา", value: user.studentId ?? "-", mono: true },
        { icon: Building2, label: "แผนกวิชา", value: user.department ?? "-" },
        { icon: GraduationCap, label: "ระดับชั้น", value: user.level ?? "-" },
        {
          icon: IdCard,
          label: "เลขบัตรประชาชน (ปกปิด)",
          value: maskedNationalId ?? "-",
          mono: true,
        },
        { icon: CalendarDays, label: "วันที่สร้างบัญชี", value: formatThaiDateLong(user.createdAt) },
      ];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="page-title">ข้อมูลส่วนตัว</h1>
        <p className="page-subtitle">ข้อมูลบัญชีผู้ใช้งานของคุณในระบบยืม–คืนหนังสือห้องสมุด</p>
      </header>

      {/* การ์ดโปรไฟล์ */}
      <section className="maroon-gradient relative overflow-hidden rounded-xl p-5 text-white shadow-maroon sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent/20 blur-2xl" />
          <div className="absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-white/5 blur-xl" />
        </div>
        <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white/10 font-display text-2xl font-bold text-accent ring-2 ring-accent/70">
            {getInitials(user.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90 ring-1 ring-white/15">
              <BadgeCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              {ROLE_LABEL[user.role] ?? user.role} · {user.isActive ? "ใช้งานปกติ" : "ถูกระงับการใช้งาน"}
            </p>
            <h2 className="mt-2 font-display text-xl font-bold leading-snug sm:text-2xl">{user.fullName}</h2>
            <p className="mt-1 text-sm text-white/75">
              {isAdmin ? (
                <>ชื่อผู้ใช้: {user.username ?? "-"}</>
              ) : (
                <>
                  รหัสนักศึกษา <span className="font-semibold tabular-nums text-white">{user.studentId ?? "-"}</span>
                  {user.department ? <> · {user.department}</> : null}
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* บัตรสมาชิกห้องสมุดดิจิทัลพร้อม QR Code (สำหรับนักศึกษา) */}
      {!isAdmin && user.studentId ? (
        <DigitalLibraryCard
          fullName={user.fullName}
          studentId={user.studentId}
          level={user.level}
          department={user.department}
          maskedNationalId={maskedNationalId ?? "x-xxxx-xxxxx-xx-x"}
        />
      ) : null}

      {/* รายละเอียดข้อมูล */}
      <section className="card overflow-hidden">
        <div className="border-b border-line/70 px-5 py-4 sm:px-6">
          <h2 className="font-display text-base font-bold text-ink">รายละเอียดบัญชี</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
            {isAdmin
              ? "ข้อมูลบัญชีผู้ดูแลระบบที่ใช้เข้าสู่ระบบจัดการห้องสมุด"
              : "ข้อมูลนักศึกษาที่ใช้ตรวจสอบตอนเข้าสู่ระบบ หากต้องการแก้ไขกรุณาติดต่อเจ้าหน้าที่ห้องสมุด"}
          </p>
        </div>
        <dl className="divide-y divide-line/70">
          {infoRows.map((row) => (
            <div key={row.label} className="flex items-start gap-3.5 px-5 py-3.5 sm:items-center sm:px-6">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary sm:mt-0">
                <row.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <dt className="w-36 shrink-0 text-xs text-ink-muted sm:w-52 sm:text-sm">{row.label}</dt>
              <dd
                className={`min-w-0 flex-1 break-words text-sm font-semibold text-ink sm:text-right sm:text-[15px] ${
                  "mono" in row && row.mono ? "tabular-nums tracking-wide" : ""
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {!isAdmin ? (
        <div className="flex items-start gap-3 rounded-xl border border-line/70 bg-white px-4 py-3.5 shadow-soft">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
            เพื่อความปลอดภัยของข้อมูลส่วนบุคคล ระบบไม่แสดงเลขบัตรประชาชนเต็ม 13 หลักบนหน้าจอ
            และปกปิดเป็นรูปแบบ <span className="font-semibold text-ink">x-xxxx-xxxxx-xx-x</span> ทุกจุด
            รวมถึงไม่ส่งข้อมูลเลขบัตรประชาชนกลับใน API ของหน้าสาธารณะ
          </p>
        </div>
      ) : null}

      {!isAdmin ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card p-4">
            <p className="text-xs text-ink-muted">ยืมพร้อมกันสูงสุด</p>
            <p className="mt-1 font-display text-xl font-bold text-primary">{MAX_ACTIVE_BORROWS} เล่ม</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-ink-muted">ระยะเวลายืมมาตรฐาน</p>
            <p className="mt-1 font-display text-xl font-bold text-primary">{LOAN_DAYS} วัน</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-ink-muted">สถานะบัญชี</p>
            <p className="mt-1 font-display text-xl font-bold text-status-greenText">ใช้งานปกติ</p>
          </div>
        </div>
      ) : null}

      {/* ออกจากระบบ */}
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-ink">ออกจากระบบ</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              เมื่อออกจากระบบแล้ว คุณจะต้องเข้าสู่ระบบใหม่อีกครั้งเพื่อใช้งานต่อ
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {isAdmin ? (
            <Link href="/admin/dashboard" className="btn-outline">
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              หน้าผู้ดูแลระบบ
            </Link>
          ) : null}
          <LogoutButton className="btn-primary px-5 py-2.5" />
        </div>
      </section>
    </div>
  );
}
