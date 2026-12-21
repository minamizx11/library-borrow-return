"use client";

import clsx from "clsx";
import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  Menu,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getInitials } from "@/lib/mask";
import { Logo } from "./Logo";
import { LogoutButton } from "./LogoutButton";
import { ThemeControls } from "./ThemeControls";

type StudentNavbarProps = {
  user: {
    fullName: string;
    role: string;
    studentId: string | null;
  };
};

const NAV_ITEMS = [
  { href: "/books", label: "คลังหนังสือ", icon: BookOpen },
  { href: "/my-borrows", label: "การยืมของฉัน", icon: CalendarDays },
  { href: "/profile", label: "ข้อมูลส่วนตัว", icon: UserRound },
];

/**
 * Top Navbar ฝั่งนักศึกษา (Glassmorphism)
 * - เมนูผู้ดูแลระบบจะแสดงเฉพาะเมื่อ role === "admin" เท่านั้น (นักศึกษาจะไม่เห็นลิงก์ /admin/*)
 */
export function StudentNavbar({ user }: StudentNavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user.role === "admin";

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/books") return pathname === "/books" || pathname.startsWith("/books/");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-stone-200/80 bg-surface/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href={isAdmin ? "/admin/dashboard" : "/books"}
          aria-label="กลับหน้าหลัก"
          className="shrink-0 rounded-lg"
        >
          <Logo />
        </Link>

        {/* เมนูหลักบนเดสก์ท็อป */}
        <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition duration-200",
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-ink-muted hover:bg-primary-soft/60 hover:text-primary"
                )}
              >
                <item.icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {/* ลิงก์ผู้ดูแลระบบแสดงเฉพาะบัญชี admin เท่านั้น */}
          {isAdmin ? (
            <Link
              href="/admin/dashboard"
              className="hidden items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-maroon transition hover:bg-primary-hover lg:inline-flex"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              หน้าผู้ดูแลระบบ
            </Link>
          ) : null}

          <div className="hidden items-center gap-2.5 sm:flex">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary ring-1 ring-primary/15"
            >
              {getInitials(user.fullName)}
            </span>
            <span className="hidden max-w-[150px] flex-col leading-tight lg:flex">
              <span className="truncate text-sm font-semibold text-ink">{user.fullName}</span>
              <span className="text-[11px] text-ink-muted">
                {isAdmin ? "ผู้ดูแลระบบ" : `รหัส ${user.studentId ?? "-"}`}
              </span>
            </span>
          </div>

          <LogoutButton
            compact
            className="hidden h-9 w-9 border border-line bg-white text-ink-muted hover:border-primary/30 hover:bg-primary-soft hover:text-primary sm:inline-flex"
          />
          <ThemeControls variant="light" />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "ปิดเมนู" : "เปิดเมนู"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink transition hover:bg-primary-soft md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* เมนูมือถือ */}
      {menuOpen ? (
        <div id="mobile-menu" className="animate-fade-in border-t border-line/70 bg-surface/90 backdrop-blur-xl md:hidden">
          <div className="space-y-1.5 px-4 py-4">
            <div className="mb-3 flex items-center gap-3 rounded-lg bg-primary-soft/70 p-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-primary ring-1 ring-primary/15"
              >
                {getInitials(user.fullName)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold text-ink">{user.fullName}</span>
                <span className="block text-xs text-ink-muted">
                  {isAdmin ? "ผู้ดูแลระบบ" : `รหัสนักศึกษา ${user.studentId ?? "-"}`}
                </span>
              </span>
            </div>

            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "flex items-center gap-3 rounded-lg px-3.5 py-3 text-sm font-semibold transition",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-ink-muted hover:bg-primary-soft/60 hover:text-primary"
                  )}
                >
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}

            {isAdmin ? (
              <Link
                href="/admin/dashboard"
                className="flex items-center gap-3 rounded-lg bg-primary px-3.5 py-3 text-sm font-semibold text-white shadow-maroon"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                หน้าผู้ดูแลระบบ
              </Link>
            ) : null}

            <LogoutButton className="mt-2 w-full border border-line bg-white py-3 text-ink hover:border-primary/30 hover:bg-primary-soft hover:text-primary" />
            <ThemeControls variant="light" className="mt-2" />
          </div>
        </div>
      ) : null}
    </header>
  );
}
