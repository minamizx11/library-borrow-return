"use client";

import clsx from "clsx";
import { AlertTriangle, Bell, CheckCircle2, ChevronRight, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatThaiDate, formatThaiDateTime } from "@/lib/date";
import type { NotificationPayload, NotificationType } from "@/lib/notifications";

type FilterKey = "all" | "due_soon" | "overdue" | "approval";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "due_soon", label: "ใกล้ครบกำหนด" },
  { key: "overdue", label: "เกินกำหนด" },
  { key: "approval", label: "ผลการอนุมัติ" },
];

const TYPE_META: Record<
  NotificationType,
  { badge: string; badgeText: string; iconWrap: string; icon: typeof Bell }
> = {
  overdue: {
    badge: "bg-status-red text-status-redText",
    badgeText: "เกินกำหนด",
    iconWrap: "bg-status-red text-status-redText",
    icon: AlertTriangle,
  },
  due_soon: {
    badge: "bg-status-amber text-status-amberText",
    badgeText: "ใกล้ครบกำหนด",
    iconWrap: "bg-status-amber text-status-amberText",
    icon: Clock,
  },
  approval: {
    badge: "bg-status-blue text-status-blueText",
    badgeText: "ผลการอนุมัติ",
    iconWrap: "bg-status-blue text-status-blueText",
    icon: CheckCircle2,
  },
  returned: {
    badge: "bg-status-green text-status-greenText",
    badgeText: "รับคืนแล้ว",
    iconWrap: "bg-status-green text-status-greenText",
    icon: CheckCircle2,
  },
};

export function NotificationsClient({ data }: { data: NotificationPayload }) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const filtered =
    filter === "all" ? data.items : data.items.filter((item) => item.type === filter);

  const countFor = (key: FilterKey) => {
    if (key === "all") return data.counts.all;
    return data.counts[key];
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-ink">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Bell className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            การแจ้งเตือน
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            ติดตามสถานะคำขอยืม วันใกล้ครบกำหนด หนังสือเกินกำหนดพร้อมค่าปรับ ({data.finePerDay} บาท/วัน) และประวัติรับคืน
          </p>
        </div>

        {data.importantCount > 0 ? (
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-status-redText/20 bg-status-red px-3.5 py-1.5 text-xs font-semibold text-status-redText tabular-nums">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            รายการสำคัญ {data.importantCount} รายการ
          </div>
        ) : null}
      </div>

      {/* ตัวกรองประเภท */}
      <div
        role="tablist"
        aria-label="กรองประเภทการแจ้งเตือน"
        className="flex flex-wrap gap-2"
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          const count = countFor(f.key);
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.key)}
              className={clsx(
                "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition",
                active
                  ? "border-primary bg-primary text-white shadow-maroon"
                  : "border-line bg-surface text-ink-muted hover:border-primary/30 hover:bg-primary-soft/60 hover:text-primary",
              )}
            >
              {f.label}
              <span
                className={clsx(
                  "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                  active ? "bg-white/20 text-white" : "bg-primary-soft text-primary",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* รายการแจ้งเตือน */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface px-6 py-14 text-center shadow-card">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Bell className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-ink">ไม่มีการแจ้งเตือนในหมวดนี้</h2>
          <p className="mt-1 text-sm text-ink-muted">
            เมื่อมีการอนุมัติคำขอยืม ใกล้ครบกำหนดคืน หรือรับคืนหนังสือ ระบบจะแสดงรายการที่นี่อัตโนมัติ
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isRejected = item.status === "rejected";
            const meta = TYPE_META[item.type];
            const Icon = isRejected ? XCircle : meta.icon;
            const iconWrap = isRejected ? "bg-status-red text-status-redText" : meta.iconWrap;
            const badgeClass = isRejected ? "bg-status-red text-status-redText" : meta.badge;
            const badgeText = isRejected ? "ปฏิเสธคำขอ" : meta.badgeText;

            return (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-start gap-4 rounded-xl border border-line bg-surface p-4 shadow-card transition hover:border-primary/35 hover:bg-primary-soft/20 sm:p-5"
              >
                <span
                  className={clsx(
                    "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    iconWrap,
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-ink sm:text-base">{item.title}</h2>
                    <span
                      className={clsx(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        badgeClass,
                      )}
                    >
                      {badgeText}
                    </span>
                    {item.fineAmount > 0 && item.type === "overdue" ? (
                      <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                        ค่าปรับสะสม {item.fineAmount.toLocaleString("th-TH")} บาท
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1 text-sm font-semibold text-primary">
                    {item.bookTitle}{" "}
                    <span className="font-normal text-ink-muted tabular-nums">
                      ({item.bookCode})
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">{item.message}</p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                    <span>อัปเดต: {formatThaiDateTime(item.createdAt)}</span>
                    {item.dueDate ? <span>กำหนดคืน: {formatThaiDate(item.dueDate)}</span> : null}
                  </div>
                </div>

                <ChevronRight
                  className="mt-2 h-5 w-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
