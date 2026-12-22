"use client";

import clsx from "clsx";
import { AlertTriangle, Bell, CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatThaiDate } from "@/lib/date";
import type { NotificationType, StudentNotification } from "@/lib/notifications";

const TYPE_STYLE: Record<
  NotificationType,
  { icon: typeof Bell; iconWrap: string; label: string }
> = {
  overdue: {
    icon: AlertTriangle,
    iconWrap: "bg-status-red text-status-redText",
    label: "เกินกำหนด",
  },
  due_soon: {
    icon: Clock,
    iconWrap: "bg-status-amber text-status-amberText",
    label: "ใกล้ครบกำหนด",
  },
  approval: {
    icon: CheckCircle2,
    iconWrap: "bg-status-blue text-status-blueText",
    label: "ผลการอนุมัติ",
  },
  returned: {
    icon: CheckCircle2,
    iconWrap: "bg-status-green text-status-greenText",
    label: "รับคืนแล้ว",
  },
};

export function StudentNotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<StudentNotification[]>([]);
  const [importantCount, setImportantCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/student/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data.ok) return;
        setItems(Array.isArray(data.items) ? data.items.slice(0, 5) : []);
        setImportantCount(typeof data.importantCount === "number" ? data.importantCount : 0);
      } catch {
        // ignore transient network errors in navbar
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={
          importantCount > 0 ? `การแจ้งเตือน ${importantCount} รายการสำคัญ` : "การแจ้งเตือน"
        }
        className={clsx(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary",
          open && "border-primary/40 bg-primary-soft text-primary",
        )}
      >
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        {importantCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-[18px] text-white tabular-nums ring-2 ring-surface">
            {importantCount > 99 ? "99+" : importantCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-surface shadow-lg sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-sm font-semibold text-ink">การแจ้งเตือน</span>
            {importantCount > 0 ? (
              <span className="rounded-full bg-status-red px-2 py-0.5 text-[11px] font-semibold text-status-redText tabular-nums">
                สำคัญ {importantCount}
              </span>
            ) : null}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line/70">
            {loading && items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-muted">กำลังโหลด...</div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-muted">ยังไม่มีรายการแจ้งเตือน</div>
            ) : (
              items.map((item) => {
                const isRejected = item.status === "rejected";
                const meta = TYPE_STYLE[item.type];
                const Icon = isRejected ? XCircle : meta.icon;
                const iconWrap = isRejected ? "bg-status-red text-status-redText" : meta.iconWrap;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 px-4 py-3 transition hover:bg-primary-soft/50"
                  >
                    <span
                      className={clsx(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        iconWrap,
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-ink">{item.title}</p>
                        <span className="shrink-0 text-[10px] text-ink-muted tabular-nums">
                          {formatThaiDate(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-primary">
                        {item.bookTitle}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-muted">{item.message}</p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-line bg-canvas/60 px-4 py-2.5 text-center text-xs font-semibold text-primary transition hover:bg-primary-soft"
          >
            ดูทั้งหมด
          </Link>
        </div>
      ) : null}
    </div>
  );
}
