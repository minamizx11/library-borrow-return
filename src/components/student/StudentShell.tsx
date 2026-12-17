"use client";

import clsx from "clsx";
import { BookOpen, History, LibraryBig, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { COLLEGE_NAME } from "@/lib/constants";

type StudentShellProps = {
  student: { fullName: string; studentId: string };
  children: ReactNode;
};

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/books",
    label: "คลังหนังสือ",
    icon: LibraryBig,
    isActive: (pathname) => pathname === "/books" || pathname.startsWith("/books/"),
  },
  {
    href: "/my-borrows",
    label: "การยืมของฉัน",
    icon: History,
    isActive: (pathname) => pathname === "/my-borrows" || pathname.startsWith("/my-borrows/"),
  },
  {
    href: "/profile",
    label: "ข้อมูลส่วนตัว",
    icon: UserRound,
    isActive: (pathname) => pathname === "/profile" || pathname.startsWith("/profile/"),
  },
];

/**
 * โครงหน้าจอฝั่งนักศึกษา: Top Navbar สีขาวโปร่งแสง (ไม่มีเมนูผู้ดูแลระบบ)
 * บนมือถือใช้แถบนำทางด้านล่างแทนเพื่อให้กดง่ายด้วยนิ้วโป้ง
 */
export function StudentShell({ student, children }: StudentShellProps) {
  const pathname = usePathname();
  const initial = student.fullName.trim().charAt(0) || "น";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="glass sticky top-0 z-40" data-print-hide>
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/books" className="group flex min-w-0 items-center gap-2.5" aria-label="ไปยังคลังหนังสือ">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-maroon transition group-hover:bg-primary-hover">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-accent" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-semibold leading-none text-primary">ห้องสมุด</span>
              <span className="mt-1 block truncate text-[11px] leading-none text-ink-muted">{COLLEGE_NAME}</span>
            </span>
          </Link>

          <nav aria-label="เมนูหลักสำหรับนักศึกษา" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                    active ? "bg-primary-soft text-primary" : "text-ink-muted hover:bg-primary-soft/60 hover:text-primary",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <div className="hidden items-center gap-2.5 rounded-full border border-line bg-white/70 py-1.5 pl-1.5 pr-3 lg:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                {initial}
              </span>
              <span className="max-w-[160px]">
                <span className="block truncate text-xs font-semibold text-ink">{student.fullName}</span>
                <span className="block text-[11px] leading-tight text-ink-muted tabular-nums">{student.studentId}</span>
              </span>
            </div>
            <LogoutButton iconOnly className="text-ink-muted hover:bg-primary-soft hover:text-primary" />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-0">{children}</main>

      <footer className="hidden border-t border-line/70 bg-white/40 py-5 text-center text-xs text-ink-muted md:block" data-print-hide>
        © {new Date().getFullYear() + 543} {COLLEGE_NAME} · ระบบยืม–คืนหนังสือห้องสมุดออนไลน์
      </footer>

      {/* แถบนำทางด้านล่างสำหรับมือถือ */}
      <nav
        aria-label="เมนูหลักสำหรับมือถือ"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(31,23,25,0.06)] backdrop-blur-xl md:hidden"
        data-print-hide
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors",
                  active ? "bg-primary-soft text-primary" : "text-ink-muted hover:text-primary",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
