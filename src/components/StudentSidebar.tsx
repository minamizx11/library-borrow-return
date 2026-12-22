"use client";

import clsx from "clsx";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Bookmark,
  CalendarDays,
  LayoutDashboard,
  Menu,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getInitials } from "@/lib/mask";
import { LogoutButton } from "./LogoutButton";
import { ThemeControls } from "./ThemeControls";

type StudentSidebarProps = {
  user: {
    fullName: string;
    role: string;
    studentId: string | null;
  };
};

const STUDENT_NAV = [
  { href: "/books", label: "คลังหนังสือ", icon: BookOpen },
  { href: "/discover", label: "แนะนำ & ยอดนิยม", icon: Sparkles },
  { href: "/favorites", label: "รายการที่บันทึก", icon: Bookmark },
  { href: "/stats", label: "สถิติการอ่าน", icon: BarChart3 },
  { href: "/my-borrows", label: "การยืมของฉัน", icon: CalendarDays },
  { href: "/guide", label: "กติกา & ชั้นหนังสือ", icon: BookMarked },
  { href: "/profile", label: "ข้อมูลส่วนตัว", icon: UserRound },
];

/** Sidebar ฝั่งนักศึกษา — ออกแบบให้เหมือน AdminSidebar (สีเลือดหมูเข้ม #4E0A1B + ทองโบราณ) */
export function StudentSidebar({ user }: StudentSidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isAdmin = user.role === "admin";

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/books") return pathname === "/books" || pathname.startsWith("/books/");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* แถบหัวด้านบนสำหรับมือถือ */}
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line/70 bg-surface/85 px-4 backdrop-blur-xl lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="เปิดเมนูห้องสมุด"
          aria-expanded={open}
          aria-controls="student-sidebar"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink transition hover:bg-primary-soft"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href={isAdmin ? "/admin/dashboard" : "/books"} className="flex min-w-0 items-center gap-2.5" aria-label="กลับหน้าคลังหนังสือ">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white ring-1 ring-accent/60">
            <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-sm font-bold text-primary">ห้องสมุด วก.กันตัง</span>
            <span className="block text-[10px] font-medium text-ink-muted">ระบบนักศึกษา</span>
          </span>
        </Link>
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary ring-1 ring-primary/15"
        >
          {getInitials(user.fullName)}
        </span>
      </header>

      {/* ฉากหลังเมื่อเปิด Sidebar บนมือถือ */}
      {open ? (
        <div
          className="no-print fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Sidebar ด้านซ้าย */}
      <aside
        id="student-sidebar"
        className={clsx(
          "no-print fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-primary-deep text-white shadow-lift transition-transform duration-200 lg:w-64 lg:translate-x-0 lg:shadow-none",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5">
          <Link href={isAdmin ? "/admin/dashboard" : "/books"} className="flex min-w-0 items-center gap-3" aria-label="กลับหน้าคลังหนังสือ">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E5C983]/80 bg-[#C8A14D]/10 shadow-[inset_0_0_0_3px_rgba(229,201,131,0.12)]">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C983]/70 bg-primary-deep">
                <BookOpen className="h-5 w-5 text-[#E5C983]" strokeWidth={1.75} aria-hidden="true" />
              </span>
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block font-display text-[15px] font-bold text-white">ห้องสมุด วก.กันตัง</span>
              <span className="mt-1 inline-flex rounded-full border border-[#E5C983]/40 bg-[#E5C983]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F1DDA4]">
                {isAdmin ? "มุมมองนักศึกษา" : "ระบบนักศึกษา"}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="ปิดเมนู"
            className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-5 h-px bg-gradient-to-r from-accent/70 via-white/10 to-transparent" aria-hidden="true" />

        <nav aria-label="เมนูห้องสมุด" className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">
            เมนูห้องสมุด
          </p>
          <ul className="space-y-1">
            {STUDENT_NAV.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-200",
                      active
                        ? "border border-[#E5C983]/70 bg-gradient-to-r from-[#E5C983] to-[#C8A14D] text-primary-deep shadow-[0_6px_16px_-8px_rgba(229,201,131,0.65)]"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent"
                      />
                    ) : null}
                    <item.icon
                      className={clsx("h-[18px] w-[18px] shrink-0", active ? "text-primary-deep" : "")}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-auto space-y-3 border-t border-white/10 px-4 py-4">
          {isAdmin ? (
            <Link
              href="/admin/dashboard"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              กลับไประบบผู้ดูแลระบบ
            </Link>
          ) : null}

          <ThemeControls variant="sidebar" className="mt-3" />

          <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.08] p-3 backdrop-blur-sm">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/90 text-xs font-bold text-primary-deep"
            >
              {getInitials(user.fullName)}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-xs font-semibold text-white">{user.fullName}</span>
              <span className="block text-[11px] tabular-nums text-white/55">
                {isAdmin ? "ผู้ดูแลระบบ" : `รหัส ${user.studentId ?? "-"}`}
              </span>
            </span>
          </div>

          <LogoutButton className="w-full border border-white/15 bg-white/5 px-3 py-2.5 text-white/85 transition hover:bg-white/15 hover:text-white" />

          <p className="text-center text-[10px] leading-relaxed text-white/35">
            วิทยาลัยการอาชีพกันตัง · อ.กันตัง จ.ตรัง
          </p>
        </div>
      </aside>
    </>
  );
}
