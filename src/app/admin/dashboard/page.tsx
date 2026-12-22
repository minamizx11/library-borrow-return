import {
  ArrowRight,
  BookOpen,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Coins,
  Hourglass,
  Library,
  Users,
  ScanBarcode,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BorrowTrendChart, type TrendDay } from "@/components/admin/BorrowTrendChart";
import { DashboardPendingList } from "@/components/admin/DashboardPendingList";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { refreshOverdue } from "@/lib/borrow-service";
import { FINE_PER_DAY } from "@/lib/constants";
import {
  bangkokDayKey,
  formatNumber,
  formatThaiDate,
  formatThaiDateLong,
  formatThaiDateTime,
  getCurrentBuddhistYear,
  getRecentBangkokDays,
} from "@/lib/date";
import { getInitials } from "@/lib/mask";
import { prisma } from "@/lib/prisma";
import { serializeRecord } from "@/lib/serializers";

export const metadata: Metadata = {
  title: "แดชบอร์ด",
};

const ACTION_TEXT: Record<string, string> = {
  pending: "ส่งคำขอยืม",
  borrowed: "ยืมหนังสือ",
  overdue: "เกินกำหนดคืน",
  returned: "คืนหนังสือ",
  rejected: "ถูกปฏิเสธคำขอ",
};

/** แดชบอร์ดผู้ดูแลระบบ — การ์ด KPI 4 ใบ + รายการเคลื่อนไหวล่าสุด + คำขอรออนุมัติ */
export default async function AdminDashboardPage() {
  await refreshOverdue();

  const now = new Date();
  const trendDays = getRecentBangkokDays(7, now);
  const trendStart = trendDays[0]?.date ?? now;

  const [
    bookAgg,
    pendingCount,
    activeCount,
    overdueCount,
    studentCount,
    fineAgg,
    recentRaw,
    pendingRaw,
    trendRaw,
  ] = await Promise.all([
      prisma.book.aggregate({
        _count: { _all: true },
        _sum: { totalQty: true, availableQty: true },
      }),
      prisma.borrowRecord.count({ where: { status: "pending" } }),
      prisma.borrowRecord.count({ where: { status: { in: ["borrowed", "overdue"] } } }),
      prisma.borrowRecord.count({ where: { status: "overdue" } }),
      prisma.user.count({ where: { role: "student" } }),
      prisma.borrowRecord.aggregate({
        _sum: { fineAmount: true },
        where: { status: "returned" },
      }),
      prisma.borrowRecord.findMany({
        include: { user: true, book: true, approver: true },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
      prisma.borrowRecord.findMany({
        where: { status: "pending" },
        include: { user: true, book: true, approver: true },
        orderBy: { createdAt: "asc" },
        take: 5,
      }),
      prisma.borrowRecord.findMany({
        where: {
          OR: [{ borrowDate: { gte: trendStart } }, { returnedAt: { gte: trendStart } }],
        },
        select: { borrowDate: true, returnedAt: true },
      }),
    ]);

  const recent = recentRaw.map((record) => serializeRecord(record, now));
  const pendingItems = pendingRaw.map((record) => serializeRecord(record, now));

  // สรุปรายวันจริง 7 วันล่าสุด: ยอดยืมตามวันที่อนุมัติ (borrowDate) และยอดคืนตามวันที่รับคืน (returnedAt)
  const weekdayFormatter = new Intl.DateTimeFormat("th-TH", { weekday: "short", timeZone: "Asia/Bangkok" });
  const trendCounts = new Map<string, { borrows: number; returns: number }>();
  for (const day of trendDays) trendCounts.set(day.key, { borrows: 0, returns: 0 });
  for (const record of trendRaw) {
    if (record.borrowDate) {
      const bucket = trendCounts.get(bangkokDayKey(record.borrowDate));
      if (bucket) bucket.borrows += 1;
    }
    if (record.returnedAt) {
      const bucket = trendCounts.get(bangkokDayKey(record.returnedAt));
      if (bucket) bucket.returns += 1;
    }
  }
  const trendData: TrendDay[] = trendDays.map((day) => {
    const counts = trendCounts.get(day.key) ?? { borrows: 0, returns: 0 };
    return {
      key: day.key,
      weekday: weekdayFormatter.format(day.date),
      dateLabel: formatThaiDate(day.date),
      fullLabel: formatThaiDate(day.date, "long"),
      borrows: counts.borrows,
      returns: counts.returns,
    };
  });

  const totalTitles = bookAgg._count._all;
  const totalCopies = bookAgg._sum.totalQty ?? 0;
  const availableCopies = bookAgg._sum.availableQty ?? 0;
  const totalFines = fineAgg._sum.fineAmount ?? 0;

  const kpis = [
    {
      label: "หนังสือในคลัง",
      value: formatNumber(totalTitles),
      unit: "รายการ",
      hint: `ทั้งหมด ${formatNumber(totalCopies)} เล่ม · คงเหลือ ${formatNumber(availableCopies)} เล่ม`,
      icon: Library,
      tone: "bg-primary-soft text-primary",
      href: "/admin/books",
      alert: false,
    },
    {
      label: "คำขอรออนุมัติ",
      value: formatNumber(pendingCount),
      unit: "รายการ",
      hint: pendingCount > 0 ? "รอการตรวจสอบและอนุมัติจากผู้ดูแลระบบ" : "ไม่มีคำขอค้างดำเนินการ",
      icon: Hourglass,
      tone: "bg-status-amber text-status-amberText",
      href: "/admin/borrows?tab=pending",
      alert: false,
    },
    {
      label: "กำลังยืมอยู่",
      value: formatNumber(activeCount),
      unit: "รายการ",
      hint:
        overdueCount > 0
          ? `เกินกำหนด ${formatNumber(overdueCount)} รายการ ต้องติดตามคืนโดยเร็ว`
          : "ไม่มีรายการเกินกำหนดคืน",
      icon: BookOpen,
      tone: "bg-status-blue text-status-blueText",
      href: "/admin/borrows?tab=borrowed",
      alert: overdueCount > 0,
    },
    {
      label: "ค่าปรับที่เรียกเก็บได้",
      value: formatNumber(totalFines),
      unit: "บาท",
      hint: `จากรายการที่คืนแล้วทั้งหมด (อัตรา ${FINE_PER_DAY} บาท/วัน)`,
      icon: Coins,
      tone: "bg-status-green text-status-greenText",
      href: "/admin/reports",
      alert: false,
    },
  ];

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-2xl border border-[#E5C983]/70 bg-gradient-to-br from-[#7C192E] to-[#4E0A1B] px-5 py-5 text-white shadow-[0_10px_26px_-14px_rgba(68,16,29,0.45)] sm:px-7 sm:py-6">
        <div aria-hidden="true" className="absolute inset-2 rounded-[14px] border border-[#E5C983]/25" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="inline-flex rounded-full border border-[#E5C983]/45 bg-[#E5C983]/15 px-3 py-1 text-xs font-semibold text-[#F1DDA4]">
              วิทยาลัยการอาชีพกันตัง · ปีการศึกษา {getCurrentBuddhistYear()}
            </p>
            <h1 className="mt-3 font-display text-2xl font-semibold leading-snug text-white sm:text-[30px]">
              แดชบอร์ดภาพรวมผู้ดูแลระบบ
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-white/75">
              ประจำวันที่ {formatThaiDateLong(now)} · นักศึกษาในระบบ{" "}
              <span className="font-semibold tabular-nums text-white">{formatNumber(studentCount)}</span> คน
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/admin/borrows?tab=all&scan=1" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#BC904F]/80 bg-white px-4 py-2.5 text-sm font-semibold text-primary shadow-sm transition hover:bg-[#F7EFD9]">
              <ScanBarcode className="h-4 w-4" aria-hidden="true" />
              สแกนบาร์โค้ด
            </Link>
            <Link href="/admin/borrows?tab=pending" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              ไปจัดการยืม–คืน
            </Link>
          </div>
        </div>
      </header>

      {/* การ์ด KPI 4 ใบ */}
      <section aria-label="ตัวชี้วัดสำคัญ" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="group relative flex min-h-[150px] flex-col overflow-hidden rounded-2xl border border-line/70 bg-surface p-5 shadow-md transition duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-lg"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#BC904F] to-[#E6C992]" />
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-[0_6px_14px_-8px_rgba(124,25,46,0.7)]">
                <kpi.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-muted">{kpi.label}</p>
                <p className="mt-1 font-display text-[32px] font-bold leading-none text-ink tabular-nums">
                  {kpi.value}
                  <span className="ml-1.5 text-xs font-medium text-ink-muted">{kpi.unit}</span>
                </p>
              </div>
            </div>
            <p
              className={`mt-3 flex items-start gap-1.5 text-xs leading-relaxed ${
                kpi.alert ? "font-medium text-status-redText" : "text-ink-muted"
              }`}
            >
              {kpi.alert ? (
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : null}
              <span>{kpi.hint}</span>
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-80 transition group-hover:opacity-100">
              ดูรายละเอียด
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </section>

      {/* กราฟแท่งเปรียบเทียบยอดยืม–คืนรอบ 7 วัน */}
      <BorrowTrendChart days={trendData} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.86fr)_minmax(0,1fr)]">
        {/* รายการเคลื่อนไหวล่าสุด */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink">รายการเคลื่อนไหวล่าสุด</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {formatNumber(recent.length)} รายการล่าสุดจากการยืม–คืนหนังสือในระบบ
              </p>
            </div>
            <Link
              href="/admin/borrows"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary-soft"
            >
              ดูทั้งหมด
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="p-5">
              <EmptyState
                compact
                icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
                title="ยังไม่มีการเคลื่อนไหวในระบบ"
                description="เมื่อนักศึกษาส่งคำขอยืมหรือผู้ดูแลระบบบันทึกการยืม–คืน รายการจะแสดงที่นี่"
              />
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {recent.map((item) => (
                <li key={item.id} className="flex items-start gap-3 px-5 py-3.5">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary ring-1 ring-primary/10"
                  >
                    {getInitials(item.student.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-relaxed text-ink">
                      <span className="font-semibold">{item.student.fullName}</span>{" "}
                      <span className="text-ink-muted">{ACTION_TEXT[item.status] ?? item.status}</span>{" "}
                      <span className="font-medium text-primary">“{item.book.title}”</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-muted">
                      <span className="tabular-nums">{formatThaiDateTime(item.updatedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.student.studentId ?? "-"}</span>
                      {item.status === "returned" && item.fineAmount > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-status-redText tabular-nums">
                            ค่าปรับ {formatNumber(item.fineAmount)} บาท
                          </span>
                        </>
                      ) : null}
                      {item.status === "overdue" && item.estimatedFine > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-status-redText tabular-nums">
                            ค่าปรับประมาณ {formatNumber(item.estimatedFine)} บาท
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <StatusBadge status={item.status} className="mt-0.5 shrink-0" />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* คำขอรออนุมัติ */}
        <section className="card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink">คำขอรออนุมัติ</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                มีคำขอรอตรวจสอบ <span className="font-semibold text-ink tabular-nums">{formatNumber(pendingCount)}</span> รายการ
              </p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-status-amber text-status-amberText">
              <Hourglass className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          {pendingItems.length === 0 ? (
            <div className="p-5">
              <EmptyState
                compact
                icon={<CircleCheck className="h-5 w-5" aria-hidden="true" />}
                title="ไม่มีคำขอค้างดำเนินการ"
                description="คำขอยืมทั้งหมดได้รับการตรวจสอบเรียบร้อยแล้ว"
              />
            </div>
          ) : (
            <DashboardPendingList items={pendingItems} />
          )}

          <div className="border-t border-line/70 p-4">
            <Link href="/admin/borrows?tab=pending" className="btn-primary w-full">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              ไปหน้าจัดการยืม–คืน
            </Link>
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-status-red bg-status-red/70 p-4 shadow-[0_8px_20px_-14px_rgba(68,16,29,0.28)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="flex items-start gap-2 text-sm leading-relaxed text-status-redText sm:items-center">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">เกินกำหนดคืน</span>
            <span className="ml-2 tabular-nums">มีรายการเกินกำหนด {formatNumber(overdueCount)} รายการ</span>
          </span>
        </p>
        <Link href="/admin/borrows?tab=overdue" className="btn-outline shrink-0 px-3.5 py-2 text-xs text-status-redText">
          ตรวจสอบรายการ
        </Link>
      </section>
    </div>
  );
}
