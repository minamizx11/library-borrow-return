"use client";

import clsx from "clsx";
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getInitials } from "@/lib/mask";
import { Logo } from "./Logo";
import { LogoutButton } from "./LogoutButton";
import { StudentNotificationBell } from "./StudentNotificationBell";
import { ThemeControls } from "./ThemeControls";

type StudentNavbarProps = {
  user: {
    fullName: string;
    role: string;
    studentId: string | null;
  };
};

const PRIMARY_NAV_ITEMS = [
  { href: "/books", label: "คลังหนังสือ", icon: BookOpen },
  { href: "/discover", label: "แนะนำ", icon: Sparkles },
  { href: "/favorites", label: "ที่บันทึก", icon: Bookmark },
  { href: "/stats", label: "สถิติ", icon: BarChart3 },
  { href: "/my-borrows", label: "การยืมของฉัน", icon: CalendarDays },
];

const SECONDARY_NAV_ITEMS = [
  { href: "/guide", label: "กติกา & ชั้นหนังสือ", icon: BookMarked },
  { href: "/profile", label: "ข้อมูลส่วนตัว", icon: UserRound },
];

const ALL_NAV_ITEMS = [
  ...PRIMARY_NAV_ITEMS,
  { href: "/notifications", label: "การแจ้งเตือน", icon: Bell },
  ...SECONDARY_NAV_ITEMS,
];

/**
 * Top Navbar ฝั่งนักศึกษา (Glassmorphism)
 * - เมนูหลักแสดง 5 รายการที่ใช้บ่อยบนเดสก์ท็อป (ซ่อนบนจอเล็กกว่า lg ใช้ hamburger menu แทน)
 * - เมนูลอง (กติกา & ชั้นหนังสือ, ข้อมูลส่วนตัว) อยู่ใน Dropdown โปรไฟล์มุมขวาบน
 */
export function StudentNavbar({ user }: StudentNavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const isAdmin = user.role === "admin";

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [profileOpen]);

  const isActive = (href: string) => {
    if (href === "/books") return pathname === "/books" || pathname.startsWith("/books/");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-parchment/70 bg-surface/90 backdrop-blur-xl dark:border-walnut/70 dark:bg-espresso/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          href={isAdmin ? "/admin/dashboard" : "/books"}
          aria-label="กลับหน้าหลัก"
          className="shrink-0 rounded-lg"
        >
          <Logo />
        </Link>

        {/* เมนูหลักบนเดสก์ท็อป (5 รายการที่ใช้บ่อย) */}
        <nav aria-label="เมนูหลัก" className="hidden min-w-0 items-center gap-1 lg:flex">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold transition duration-200 xl:px-3",
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-ink-muted hover:bg-primary-soft/60 hover:text-primary"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* ลิงก์ผู้ดูแลระบบแสดงเฉพาะบัญชี admin เท่านั้น */}
          {isAdmin ? (
            <Link
              href="/admin/dashboard"
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white shadow-maroon transition hover:bg-primary-hover xl:inline-flex"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              ผู้ดูแลระบบ
            </Link>
          ) : null}

          {!isAdmin ? <StudentNotificationBell /> : null}

          <ThemeControls variant="light" inline className="shrink-0" />

          {/* Profile dropdown (กติกา & ชั้นหนังสือ, ข้อมูลส่วนตัว) */}
          <div ref={profileRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label="เมนูโปรไฟล์และกติกาห้องสมุด"
              className={clsx(
                "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface pl-0.5 pr-2 transition hover:border-primary/30 hover:bg-primary-soft",
                profileOpen && "border-primary/40 bg-primary-soft"
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary ring-1 ring-primary/15"
              >
                {getInitials(user.fullName)}
              </span>
              <span className="hidden max-w-[120px] truncate text-xs font-semibold text-ink 2xl:inline">
                {user.fullName}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            </button>

            {profileOpen ? (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
              >
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                  <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                    {isAdmin ? "ผู้ดูแลระบบ" : `รหัสนักศึกษา ${user.studentId ?? "-"}`}
                  </p>
                </div>
                <div className="py-1.5">
                  {SECONDARY_NAV_ITEMS.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className={clsx(
                          "flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium transition",
                          active
                            ? "bg-primary-soft text-primary"
                            : "text-ink hover:bg-primary-soft/60 hover:text-primary"
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <LogoutButton
            compact
            className="hidden h-9 w-9 shrink-0 border border-line bg-surface text-ink-muted hover:border-primary/30 hover:bg-primary-soft hover:text-primary sm:inline-flex"
          />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "ปิดเมนู" : "เปิดเมนู"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink transition hover:bg-primary-soft lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* เมนูมือถือ / แท็บเล็ต (< lg) */}
      {menuOpen ? (
        <div id="mobile-menu" className="animate-fade-in border-t border-line/70 bg-surface/95 backdrop-blur-xl lg:hidden">
          <div className="space-y-1.5 px-4 py-4">
            <div className="mb-3 flex items-center gap-3 rounded-lg bg-primary-soft/70 p-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-bold text-primary ring-1 ring-primary/15"
              >
                {getInitials(user.fullName)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold text-ink">{user.fullName}</span>
                <span className="block text-xs text-ink-muted tabular-nums">
                  {isAdmin ? "ผู้ดูแลระบบ" : `รหัสนักศึกษา ${user.studentId ?? "-"}`}
                </span>
              </span>
            </div>

            {ALL_NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition",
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

            {isAdmin ? (
              <Link
                href="/admin/dashboard"
                className="flex items-center gap-3 rounded-lg bg-primary px-3.5 py-3 text-sm font-semibold text-white shadow-maroon"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                หน้าผู้ดูแลระบบ
              </Link>
            ) : null}

            <LogoutButton className="mt-2 w-full border border-line bg-surface py-3 text-ink hover:border-primary/30 hover:bg-primary-soft hover:text-primary" />
          </div>
        </div>
      ) : null}
    </header>
  );
}
