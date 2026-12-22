"use client";

import clsx from "clsx";
import { Bookmark, Compass, History, LibraryBig, QrCode, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type BottomNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
  {
    href: "/books",
    label: "คลัง",
    icon: LibraryBig,
    isActive: (pathname) => pathname === "/books" || pathname.startsWith("/books/"),
  },
  {
    href: "/discover",
    label: "แนะนำ",
    icon: Compass,
    isActive: (pathname) => pathname === "/discover" || pathname.startsWith("/discover/"),
  },
  {
    href: "/favorites",
    label: "บันทึก",
    icon: Bookmark,
    isActive: (pathname) => pathname === "/favorites" || pathname.startsWith("/favorites/"),
  },
  {
    href: "/my-borrows",
    label: "การยืม",
    icon: History,
    isActive: (pathname) => pathname === "/my-borrows" || pathname.startsWith("/my-borrows/"),
  },
  {
    href: "/profile",
    label: "บัตร QR",
    icon: QrCode,
    isActive: (pathname) => pathname === "/profile" || pathname.startsWith("/profile/"),
  },
];

/**
 * แถบเมนูล่างสำหรับมือถือ/แท็บเล็ตขนาดเล็ก (lg:hidden)
 * 5 ปุ่มลัดสำหรับนิ้วโป้ง: คลัง / แนะนำ / บันทึก / การยืม / บัตร QR
 * ไฮไลต์แท็บปัจจุบันด้วยสีเลือดหมู (#7C192E) และทองโบราณ (#BC904F) ใน Dark mode
 */
export function StudentBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="เมนูล่างสำหรับนักศึกษา"
      data-testid="student-bottom-nav"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-surface/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgba(31,23,25,0.18)] backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5 px-2 py-1">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const active = item.isActive(pathname);
          const Icon = item.icon;
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium leading-tight transition-colors",
                  active
                    ? "text-[#7C192E] dark:text-[#BC904F]"
                    : "text-ink-muted hover:text-[#7C192E] dark:hover:text-[#BC904F]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "absolute top-0 h-0.5 w-6 rounded-full transition-opacity",
                    active ? "bg-[#7C192E] opacity-100 dark:bg-[#BC904F]" : "opacity-0",
                  )}
                />
                <Icon strokeWidth={1.75} className="h-[22px] w-[22px] shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
