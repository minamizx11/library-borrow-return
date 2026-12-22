import {
  Award,
  BarChart3,
  BookCheck,
  BookOpen,
  CheckCircle2,
  Clock3,
  Library,
  Sparkles,
  Target,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES } from "@/lib/constants";
import { formatNumber } from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "สถิติการอ่าน",
};

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const MONTHLY_GOAL = 4;

type ReaderBadge = {
  title: string;
  subtitle: string;
  minBooks: number;
  nextBooks: number | null;
};

function getReaderBadge(totalBorrowed: number): ReaderBadge {
  if (totalBorrowed >= 10) {
    return {
      title: "หนอนหนังสือ วก.กันตัง",
      subtitle: "สุดยอดนักอ่านประจำห้องสมุดวิทยาลัยการอาชีพกันตัง",
      minBooks: 10,
      nextBooks: null,
    };
  }
  if (totalBorrowed >= 4) {
    return {
      title: "นักอ่านตัวยง",
      subtitle: `ยืมอีก ${formatNumber(10 - totalBorrowed)} เล่มเพื่อเลื่อนระดับเป็นหนอนหนังสือ วก.กันตัง`,
      minBooks: 4,
      nextBooks: 10,
    };
  }
  return {
    title: "นักอ่านเริ่มต้น",
    subtitle: `ยืมอีก ${formatNumber(Math.max(1, 4 - totalBorrowed))} เล่มเพื่อเลื่อนระดับเป็นนักอ่านตัวยง`,
    minBooks: 0,
    nextBooks: 4,
  };
}

/** หน้าสถิติการอ่านฝั่งนักศึกษา (/stats) — ดึงข้อมูลจริงจาก borrow_records และ books */
export default async function StatsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const records = await prisma.borrowRecord.findMany({
    where: { userId: user.id },
    include: {
      book: {
        select: {
          category: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const validRecords = records.filter((r) => r.status !== "rejected");
  const totalBorrowed = validRecords.length;
  const returnedRecords = validRecords.filter((r) => r.status === "returned");
  const returnedCount = returnedRecords.length;
  const activeCount = validRecords.filter(
    (r) => r.status === "borrowed" || r.status === "overdue"
  ).length;

  const onTimeCount = returnedRecords.filter((r) => {
    if (!r.dueDate || !r.returnedAt) return true;
    return r.returnedAt.getTime() <= r.dueDate.getTime();
  }).length;
  const onTimePercent =
    returnedCount > 0 ? Math.round((onTimeCount / returnedCount) * 100) : 100;

  // คำนวณย้อนหลัง 6 เดือน
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: THAI_MONTHS_SHORT[d.getMonth()],
      count: 0,
    };
  });
  const monthMap = new Map(months.map((m) => [m.key, m]));

  for (const r of validRecords) {
    const dateRef = r.borrowDate ?? r.createdAt;
    const key = `${dateRef.getFullYear()}-${dateRef.getMonth()}`;
    const entry = monthMap.get(key);
    if (entry) entry.count += 1;
  }

  const maxMonthCount = Math.max(1, ...months.map((m) => m.count));
  const currentMonthKey = `${now.getFullYear()}-${now.getMonth()}`;
  const currentMonthCount = monthMap.get(currentMonthKey)?.count ?? 0;
  const goalPercent = Math.min(100, Math.round((currentMonthCount / MONTHLY_GOAL) * 100));

  // สรุป 4 หมวดหมู่หลัก
  const categoryCounts = new Map<string, number>();
  for (const cat of CATEGORIES) categoryCounts.set(cat, 0);
  for (const r of validRecords) {
    const cat = r.book?.category ?? "ความรู้ทั่วไป";
    categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
  }
  const categoryStats = Array.from(categoryCounts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  const maxCategoryCount = Math.max(1, ...categoryStats.map((c) => c.count));

  const badge = getReaderBadge(totalBorrowed);

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#BC904F]/40 bg-gradient-to-br from-[#0B0604] via-[#5B3B23] to-[#7C192E] p-6 text-[#FAF6F0] shadow-[0_18px_38px_-14px_rgba(11,6,4,0.55)] sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#BC904F]/25 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#BC904F]/45 bg-black/25 px-3 py-1 text-xs font-semibold text-[#F4DFB4]">
              <BarChart3 className="h-3.5 w-3.5 text-[#BC904F]" aria-hidden="true" />
              ข้อมูลจากประวัติการยืมจริงในระบบ
            </p>
            <h1 className="mt-2.5 font-display text-2xl font-bold leading-snug text-[#FAF6F0] sm:text-[28px]">
              สถิติการอ่าน
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-[#D3C4B4]">
              ติดตามความก้าวหน้าการอ่าน เป้าหมายรายเดือน และหมวดหมู่ที่คุณสนใจ
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-[#BC904F]/40 bg-black/30 px-4 py-3 backdrop-blur-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#BC904F]/20 text-[#F4DFB4]">
              <Award className="h-6 w-6 text-[#BC904F]" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11px] text-[#D3C4B4]">ระดับนักอ่านของคุณ</span>
              <span className="block font-display text-sm font-bold text-[#F4DFB4] sm:text-base">
                {badge.title}
              </span>
            </div>
          </div>
        </div>
      </section>

      {totalBorrowed === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6 text-[#BC904F]" aria-hidden="true" />}
          title="ยังไม่มีประวัติการอ่าน"
          description="เมื่อคุณเริ่มยืมหนังสือจากห้องสมุด ระบบจะสรุปสถิติการอ่าน เป้าหมายรายเดือน และเหรียญระดับนักอ่านให้ที่นี่โดยอัตโนมัติ"
          action={
            <Link
              href="/books"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#7C192E] px-5 py-2.5 text-sm font-semibold text-white shadow-maroon transition hover:bg-[#5E0C21]"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              เริ่มเลือกหนังสือเล่มแรก
            </Link>
          }
        />
      ) : (
        <>
          {/* KPI 4 ช่อง */}
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#D3C4B4]/70 bg-surface p-4 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">ยืมทั้งหมด</span>
                <Library className="h-4 w-4 text-[#BC904F]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-ink sm:text-3xl">
                {formatNumber(totalBorrowed)}
                <span className="ml-1 text-xs font-normal text-ink-muted">เล่ม</span>
              </p>
            </div>

            <div className="rounded-2xl border border-[#D3C4B4]/70 bg-surface p-4 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">คืนแล้ว</span>
                <BookCheck className="h-4 w-4 text-[#77897F]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-ink sm:text-3xl">
                {formatNumber(returnedCount)}
                <span className="ml-1 text-xs font-normal text-ink-muted">เล่ม</span>
              </p>
            </div>

            <div className="rounded-2xl border border-[#D3C4B4]/70 bg-surface p-4 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">กำลังยืม</span>
                <Clock3 className="h-4 w-4 text-[#5B3B23] dark:text-[#BC904F]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-ink sm:text-3xl">
                {formatNumber(activeCount)}
                <span className="ml-1 text-xs font-normal text-ink-muted">เล่ม</span>
              </p>
            </div>

            <div className="rounded-2xl border border-[#D3C4B4]/70 bg-surface p-4 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">คืนตรงเวลา</span>
                <CheckCircle2 className="h-4 w-4 text-[#77897F]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#77897F] sm:text-3xl">
                {formatNumber(onTimePercent)}
                <span className="ml-0.5 text-sm font-semibold">%</span>
              </p>
            </div>
          </section>

          {/* Reading Goal + Badge Progress */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#BC904F]/35 bg-surface p-5 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-[#BC904F]" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-ink">
                    เป้าหมายการอ่านรายเดือน
                  </h2>
                </div>
                <span className="rounded-full bg-[#BC904F]/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#5B3B23] dark:text-[#F4DFB4]">
                  {formatNumber(currentMonthCount)} / {formatNumber(MONTHLY_GOAL)} เล่ม
                </span>
              </div>
              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#D3C4B4]/40 dark:bg-walnut/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#5B3B23] via-[#BC904F] to-[#D9B16C] transition-all duration-500"
                  style={{ width: `${goalPercent}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                {currentMonthCount >= MONTHLY_GOAL
                  ? "ยอดเยี่ยม! คุณบรรลุเป้าหมายการอ่านประจำเดือนนี้แล้ว"
                  : `อ่านเพิ่มอีก ${formatNumber(MONTHLY_GOAL - currentMonthCount)} เล่มเพื่อพิชิตเป้าหมายเดือนนี้ (${formatNumber(goalPercent)}%)`}
              </p>
            </div>

            <div className="rounded-2xl border border-[#BC904F]/35 bg-surface p-5 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#BC904F]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-ink">
                  เหรียญระดับนักอ่าน
                </h2>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  { label: "นักอ่านเริ่มต้น", active: totalBorrowed >= 0 },
                  { label: "นักอ่านตัวยง (4+)", active: totalBorrowed >= 4 },
                  { label: "หนอนหนังสือ วก.กันตัง (10+)", active: totalBorrowed >= 10 },
                ].map((tier) => (
                  <span
                    key={tier.label}
                    className={
                      tier.active
                        ? "rounded-full border border-[#BC904F] bg-[#BC904F]/20 px-3 py-1 text-xs font-semibold text-[#5B3B23] dark:text-[#F4DFB4]"
                        : "rounded-full border border-line bg-canvas px-3 py-1 text-xs text-ink-muted dark:border-walnut/60"
                    }
                  >
                    {tier.label}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">{badge.subtitle}</p>
            </div>
          </section>

          {/* กราฟแท่ง 6 เดือน + หมวดหมู่ที่อ่านบ่อยที่สุด */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#D3C4B4]/70 bg-surface p-5 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <h2 className="font-display text-base font-bold text-ink">
                จำนวนหนังสือที่ยืมย้อนหลัง 6 เดือน
              </h2>
              <div className="mt-5 flex h-48 items-end justify-between gap-2 sm:gap-4">
                {months.map((m) => {
                  const heightPercent =
                    m.count > 0 ? Math.max(14, Math.round((m.count / maxMonthCount) * 100)) : 4;
                  return (
                    <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-xs font-semibold tabular-nums text-ink-muted">
                        {formatNumber(m.count)}
                      </span>
                      <div className="flex h-32 w-full items-end justify-center">
                        <div
                          className={
                            m.count > 0
                              ? "w-full max-w-[40px] rounded-t-lg bg-gradient-to-t from-[#5B3B23] to-[#BC904F] shadow-sm transition-all duration-300"
                              : "w-full max-w-[40px] rounded-t-lg bg-[#D3C4B4]/40 dark:bg-walnut/40"
                          }
                          style={{ height: `${heightPercent}%` }}
                          title={`${m.label}: ${m.count} เล่ม`}
                        />
                      </div>
                      <span className="text-xs font-medium text-ink-muted">{m.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#D3C4B4]/70 bg-surface p-5 shadow-sm dark:border-walnut/70 dark:bg-espresso/90">
              <h2 className="font-display text-base font-bold text-ink">
                หมวดหมู่ที่อ่านบ่อยที่สุด
              </h2>
              <div className="mt-5 space-y-4">
                {categoryStats.map((item) => {
                  const widthPercent =
                    item.count > 0
                      ? Math.max(8, Math.round((item.count / maxCategoryCount) * 100))
                      : 0;
                  return (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-ink">{item.category}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-[#5B3B23] dark:text-[#F4DFB4]">
                          {formatNumber(item.count)} เล่ม
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#D3C4B4]/35 dark:bg-walnut/45">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7C192E] to-[#BC904F] transition-all duration-500"
                          style={{ width: `${widthPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
