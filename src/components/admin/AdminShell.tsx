"use client";

import clsx from "clsx";
import {
  ArrowLeftRight,
  BarChart3,
  BookCopy,
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  Menu,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { COLLEGE_NAME, LIBRARY_NAME } from "@/lib/constants";

type AdminShellProps = {
  admin: { fullName: string; username: string };
  todayLabel: string;
  yearLabel: string;
  children: ReactNode;
};

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

type NavSection = {
  title: string;
  items: NavItem[];
};

const NAV_SECTIONS: NavSection[] = [
  {
    title: "ภาพรวมระบบ",
    items: [
      {
        href: "/admin/dashboard",
        label: "แดชบอร์ด",
        icon: LayoutDashboard,
        isActive: (pathname) => pathname === "/admin/dashboard",
      },
    ],
  },
  {
    title: "บริหารห้องสมุด",
    items: [
      {
        href: "/admin/borrows",
        label: "การยืม–คืนหนังสือ",
        icon: ArrowLeftRight,
        isActive: (pathname) => pathname === "/admin/borrows" || pathname.startsWith("/admin/borrows/"),
      },
      {
        href: "/admin/books",
        label: "จัดการหนังสือ",
        icon: BookCopy,
        isActive: (pathname) => pathname === "/admin/books" || pathname.startsWith("/admin/books/"),
      },
      {
        href: "/admin/students",
        label: "ข้อมูลนักศึกษา",
        icon: Users,
        isActive: (pathname) => pathname === "/admin/students" || pathname.startsWith("/admin/students/"),
      },
    ],
  },
  {
    title: "ข้อมูลและรายงาน",
    items: [
      {
        href: "/admin/reports",
        label: "รายงานสรุป",
        icon: BarChart3,
        isActive: (pathname) => pathname === "/admin/reports" || pathname.startsWith("/admin/reports/"),
      },
    ],
  },
];

function getPageTitle(pathname: string): string {
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (item.isActive(pathname)) return item.label;
    }
  }
  return "ระบบจัดการห้องสมุด";
}

/**
 * โครงหน้าจอผู้ดูแลระบบ: Sidebar สีเลือดหมูเข้มด้านซ้าย + แถบหัวข้อด้านบน
 * รองรับมือถือด้วยการเปิด/ปิด Sidebar แบบ Drawer และซ่อนทั้งหมดเมื่อพิมพ์รายงาน
 */
export function AdminShell({ admin, todayLabel, yearLabel, children }: AdminShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pageTitle = getPageTitle(pathname);
  const initial = admin.fullName.trim().charAt(0) || "ผ";

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-canvas">
      {/* ------------------------------ Sidebar ------------------------------ */}
      <aside
        data-print-hide
        aria-label="เมนูผู้ดูแลระบบ"
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-gradient-to-b from-[#4E0A1B] via-[#450818] to-[#360612] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-white/10 px-5">
          <Link href="/admin/dashboard" className="flex min-w-0 items-center gap-2.5" aria-label="ไปยังแดชบอร์ดผู้ดูแลระบบ">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-accent ring-1 ring-white/15">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#4E0A1B] bg-accent" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-semibold leading-none text-white">ห้องสมุด</span>
              <span className="mt-1 block truncate text-[11px] leading-none text-white/55">{COLLEGE_NAME}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="ปิดเมนู"
            className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-5">
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-accent/25 bg-accent/10 px-3 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-[#2A1C02]">
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold leading-tight text-accent">โหมดผู้ดูแลระบบ</p>
              <p className="truncate text-[11px] leading-tight text-white/60">{admin.username}</p>
            </div>
          </div>

          <nav className="space-y-5">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title}>
                <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">{section.title}</p>
                <div className="mt-2 space-y-1">
                  {section.items.map((item) => {
                    const active = item.isActive(pathname);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={clsx(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                          active
                            ? "bg-white/[0.12] text-white shadow-inner"
                            : "text-white/65 hover:bg-white/[0.06] hover:text-white",
                        )}
                      >
                        {active ? (
                          <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent" aria-hidden="true" />
                        ) : null}
                        <Icon
                          className={clsx("h-[18px] w-[18px] shrink-0 transition-colors", active ? "text-accent" : "text-white/50 group-hover:text-white/80")}
                          aria-hidden="true"
                        />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-white/10 p-3.5">
          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-sm font-semibold text-accent">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{admin.fullName}</p>
              <p className="mt-0.5 truncate text-[11px] text-white/50">ผู้ดูแลระบบ</p>
            </div>
          </div>
          <LogoutButton
            className="mt-2 w-full justify-center text-white/70 hover:bg-white/10 hover:text-white"
            label="ออกจากระบบ"
          />
          <p className="mt-3 text-center text-[10px] leading-relaxed text-white/35">{LIBRARY_NAME}</p>
        </div>
      </aside>

      {/* พื้นหลังมืดเมื่อเปิด Drawer บนมือถือ */}
      {sidebarOpen ? (
        <button
          type="button"
          aria-label="ปิดเมนูด้านข้าง"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-ink/55 backdrop-blur-sm animate-fade-in lg:hidden"
          data-print-hide
        />
      ) : null}

      {/* ------------------------------ พื้นที่เนื้อหาหลัก ------------------------------ */}
      <div className="flex min-h-screen flex-col lg:pl-[272px] print:pl-0">
        <header data-print-hide className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="เปิดเมนูด้านข้าง"
              className="btn-icon -ml-1.5 text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <p className="hidden text-[11px] leading-none text-ink-muted lg:block">ระบบจัดการห้องสมุด</p>
              <h1 className="truncate font-display text-base font-semibold leading-tight text-ink lg:mt-1 lg:text-lg">
                {pageTitle}
              </h1>
            </div>

            <div className="ml-auto flex items-center gap-2.5 sm:gap-3.5">
              <span className="hidden items-center gap-2 rounded-full border border-line bg-canvas/70 px-3 py-1.5 text-xs text-ink-muted xl:flex">
                <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {todayLabel}
              </span>
              <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                  {initial}
                </span>
                <div className="hidden max-w-[180px] sm:block">
                  <p className="truncate text-xs font-semibold text-ink">{admin.fullName}</p>
                  <p className="text-[11px] leading-tight text-ink-muted">ผู้ดูแลระบบ</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main data-print-content className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>

        <footer data-print-hide className="px-4 pb-5 text-center text-[11px] text-ink-muted sm:px-6 lg:px-8">
          © {yearLabel} {COLLEGE_NAME} · ระบบยืม–คืนหนังสือห้องสมุดออนไลน์
        </footer>
      </div>
    </div>
  );
}
