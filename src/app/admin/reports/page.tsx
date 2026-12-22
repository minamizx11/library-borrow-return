import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Coins,
  Download,
  FileBarChart,
  Hourglass,
  Printer,
  TrendingUp,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookCover } from "@/components/BookCover";
import { EmptyState } from "@/components/EmptyState";
import { PrintButton } from "@/components/PrintButton";
import { refreshOverdue } from "@/lib/borrow-service";
import { COLLEGE_NAME, FINE_PER_DAY, LIBRARY_NAME } from "@/lib/constants";
import {
  THAI_MONTHS_FULL,
  bangkokMonthStart,
  bangkokYearMonth,
  formatNumber,
  formatThaiDate,
  formatThaiDateTime,
  formatThaiTime,
  getCurrentBuddhistYear,
  getOverdueDays,
} from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "รายงานสรุป",
};

type SearchParams = { month?: string | string[] };

function parseMonthKey(raw: string | undefined): { year: number; month: number } {
  const now = bangkokYearMonth(new Date());
  if (!raw) return now;
  const match = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!match) return now;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return now;
  return { year, month: month - 1 };
}

function monthKey(year: number, monthIndex: number): string {
  const normalized = new Date(Date.UTC(year, monthIndex, 1));
  return `${normalized.getUTCFullYear()}-${String(normalized.getUTCMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(year: number, monthIndex: number, delta: number): string {
  const d = new Date(Date.UTC(year, monthIndex + delta, 2));
  return monthKey(d.getUTCFullYear(), d.getUTCMonth());
}

function inRange(date: Date | null | undefined, start: Date, end: Date): boolean {
  if (!date) return false;
  const time = date.getTime();
  return time >= start.getTime() && time < end.getTime();
}

/** หน้ารายงานสรุปการยืม–คืนรายเดือน + หนังสือยอดนิยม (รองรับการพิมพ์ A4) */
export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const rawMonth = Array.isArray(params.month) ? params.month[0] : params.month;
  const { year, month } = parseMonthKey(rawMonth);
  const monthIndex = month;

  const start = bangkokMonthStart(year, monthIndex);
  const end = bangkokMonthStart(year, monthIndex + 1);
  const prevKey = shiftMonth(year, monthIndex, -1);
  const nextKey = shiftMonth(year, monthIndex, 1);
  const currentKey = monthKey(bangkokYearMonth(new Date()).year, bangkokYearMonth(new Date()).month);
  const isCurrentMonth = monthKey(year, monthIndex) === currentKey;
  const buddhistYear = year + 543;
  const monthLabel = `${THAI_MONTHS_FULL[monthIndex]} ${buddhistYear}`;

  await refreshOverdue();

  const records = await prisma.borrowRecord.findMany({
    include: { user: true, book: true, approver: true },
    orderBy: [{ createdAt: "desc" }],
  });

  const now = new Date();
  const generatedAt = now;

  /* ---------- สรุปภาพรวมรายเดือน ---------- */
  const requestsInMonth = records.filter((r) => inRange(r.createdAt, start, end));
  const approvedInMonth = records.filter((r) => inRange(r.borrowDate, start, end));
  const returnsInMonth = records.filter((r) => inRange(r.returnedAt, start, end));
  const overdueReturns = returnsInMonth.filter((r) => r.fineAmount > 0);
  const rejectedInMonth = requestsInMonth.filter((r) => r.status === "rejected");
  const finesInMonth = returnsInMonth.reduce((sum, r) => sum + r.fineAmount, 0);
  const finesAllTime = records
    .filter((r) => r.status === "returned")
    .reduce((sum, r) => sum + r.fineAmount, 0);

  const activeNow = records.filter((r) => r.status === "borrowed" || r.status === "overdue");
  const overdueNow = records.filter((r) => r.status === "overdue");
  const pendingNow = records.filter((r) => r.status === "pending");
  // ประมาณการค่าปรับปัจจุบันคิดจากจำนวนวันเกินกำหนดตามปฏิทินไทย
  const overdueEstimatedFine = overdueNow.reduce(
    (sum, r) => sum + getOverdueDays(r.dueDate, now) * FINE_PER_DAY,
    0
  );

  const summaryCards = [
    {
      label: "คำขอยืมในเดือนนี้",
      value: formatNumber(requestsInMonth.length),
      unit: "รายการ",
      hint: `อนุมัติแล้ว ${formatNumber(approvedInMonth.length)} · ถูกปฏิเสธ ${formatNumber(rejectedInMonth.length)}`,
      icon: ClipboardList,
      tone: "bg-primary-soft text-primary",
    },
    {
      label: "ยอดอนุมัติให้ยืม",
      value: formatNumber(approvedInMonth.length),
      unit: "รายการ",
      hint: "นับตามวันที่อนุมัติ (วันเริ่มต้นการยืม)",
      icon: BookOpen,
      tone: "bg-status-blue text-status-blueText",
    },
    {
      label: "รับคืนในเดือนนี้",
      value: formatNumber(returnsInMonth.length),
      unit: "รายการ",
      hint: `คืนตรงกำหนด ${formatNumber(returnsInMonth.length - overdueReturns.length)} · เกินกำหนด ${formatNumber(overdueReturns.length)}`,
      icon: CircleCheck,
      tone: "bg-status-green text-status-greenText",
    },
    {
      label: "ค่าปรับที่จัดเก็บได้",
      value: formatNumber(finesInMonth),
      unit: "บาท",
      hint: `จากรายการคืนเกินกำหนด ${formatNumber(overdueReturns.length)} รายการ (${FINE_PER_DAY} บาท/วัน)`,
      icon: Coins,
      tone: "bg-status-amber text-status-amberText",
    },
  ];

  /* ---------- หนังสือยอดนิยม (สะสมทั้งหมด + ภายในเดือน) ---------- */
  type PopularRow = {
    book: (typeof records)[number]["book"];
    totalApproved: number;
    inMonth: number;
    totalReturned: number;
    onLoan: number;
  };
  const popularMap = new Map<number, PopularRow>();
  for (const record of records) {
    if (record.status === "pending" || record.status === "rejected") continue;
    let row = popularMap.get(record.book.id);
    if (!row) {
      row = {
        book: record.book,
        totalApproved: 0,
        inMonth: 0,
        totalReturned: 0,
        onLoan: 0,
      };
      popularMap.set(record.book.id, row);
    }
    row.totalApproved += 1;
    if (inRange(record.borrowDate, start, end)) row.inMonth += 1;
    if (record.status === "returned") row.totalReturned += 1;
    if (record.status === "borrowed" || record.status === "overdue") row.onLoan += 1;
  }
  const popularBooks = Array.from(popularMap.values())
    .sort((a, b) => b.totalApproved - a.totalApproved || b.inMonth - a.inMonth || a.book.title.localeCompare(b.book.title, "th"))
    .slice(0, 8);
  const maxPopular = Math.max(1, ...popularBooks.map((row) => row.totalApproved));

  /* ---------- สรุปตามหมวดหมู่ ---------- */
  type CategoryRow = { category: string; inMonth: number; total: number };
  const categoryMap = new Map<string, CategoryRow>();
  for (const record of records) {
    if (record.status === "pending" || record.status === "rejected") continue;
    const key = record.book.category;
    let row = categoryMap.get(key);
    if (!row) {
      row = { category: key, inMonth: 0, total: 0 };
      categoryMap.set(key, row);
    }
    row.total += 1;
    if (inRange(record.borrowDate, start, end)) row.inMonth += 1;
  }
  const categoryRows = Array.from(categoryMap.values()).sort(
    (a, b) => b.inMonth - a.inMonth || b.total - a.total
  );
  const monthApprovedTotal = categoryRows.reduce((sum, row) => sum + row.inMonth, 0);
  const maxCategory = Math.max(1, ...categoryRows.map((row) => Math.max(row.inMonth, row.total)));

  /* ---------- รายการเคลื่อนไหวในเดือนที่เลือก ---------- */
  const monthActivity = records
    .filter(
      (r) =>
        inRange(r.createdAt, start, end) ||
        inRange(r.borrowDate, start, end) ||
        inRange(r.returnedAt, start, end)
    )
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return (
    <div className="space-y-5 print:space-y-4">
      {/* หัวเรื่องรายงาน */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="no-print text-xs font-semibold uppercase tracking-[0.16em] text-accent-dark">
            ผู้ดูแลระบบ · รายงานและสถิติ
          </p>
          <h1 className="page-title mt-1">รายงานสรุปการยืม–คืนหนังสือ</h1>
          <p className="page-subtitle">
            ประจำเดือน{monthLabel} · {LIBRARY_NAME}
          </p>
        </div>

        <div className="no-print flex flex-col gap-2 sm:flex-row sm:items-center">
          <Link href={`/admin/reports?month=${prevKey}`} className="btn-outline px-3 py-2.5" aria-label="ดูเดือนก่อนหน้า">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden">เดือนก่อนหน้า</span>
          </Link>
          <form method="get" action="/admin/reports" className="flex flex-1 gap-2 sm:flex-none">
            <label htmlFor="report-month" className="sr-only">
              เลือกเดือนที่ต้องการดูรายงาน
            </label>
            <input
              id="report-month"
              type="month"
              name="month"
              defaultValue={monthKey(year, monthIndex)}
              className="field-input py-2.5 tabular-nums sm:w-44"
            />
            <button type="submit" className="btn-outline shrink-0 px-3.5 py-2.5">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              ดูรายงาน
            </button>
          </form>
          <Link href={`/admin/reports?month=${nextKey}`} className="btn-outline px-3 py-2.5" aria-label="ดูเดือนถัดไป">
            <span className="sm:hidden">เดือนถัดไป</span>
          </Link>
          <a
            href={`/api/admin/reports/export?month=${monthKey(year, monthIndex)}`}
            download
            className="btn-gold px-3.5 py-2.5"
            aria-label={`ส่งออกรายงานเดือน${monthLabel} เป็นไฟล์ CSV สำหรับ Excel`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            ส่งออก Excel/CSV
          </a>
          <PrintButton />
        </div>
      </header>

      {!isCurrentMonth ? (
        <p className="no-print flex items-center gap-2 rounded-lg bg-status-blue px-4 py-2.5 text-xs font-medium text-status-blueText">
          <FileBarChart className="h-4 w-4 shrink-0" aria-hidden="true" />
          คุณกำลังดูรายงานย้อนหลังของเดือน{monthLabel}
          <Link href="/admin/reports" className="ml-auto shrink-0 font-semibold underline underline-offset-2">
            กลับเดือนปัจจุบัน
          </Link>
        </p>
      ) : null}

      {/* หัวกระดาษสำหรับพิมพ์ */}
      <section className="hidden border-b-2 border-primary pb-3 text-center print:block">
        <p className="font-display text-xl font-bold text-primary">{LIBRARY_NAME}</p>
        <p className="mt-0.5 text-sm text-ink">{COLLEGE_NAME} · อำเภอกันตัง จังหวัดตรัง</p>
        <h2 className="mt-2 font-display text-lg font-bold text-ink">
          รายงานสรุปการยืม–คืนหนังสือ ประจำเดือน{monthLabel}
        </h2>
      </section>

      {/* การ์ดสรุปรายเดือน */}
      <section aria-label="สรุปภาพรวมรายเดือน" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className="card print-plain print-avoid-break p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-muted">{card.label}</p>
                <p className="mt-1.5 font-display text-[28px] font-bold leading-none tabular-nums text-ink">
                  {card.value}
                  <span className="ml-1.5 text-xs font-medium text-ink-muted">{card.unit}</span>
                </p>
              </div>
              <span className={`no-print flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
                <card.icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">{card.hint}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* หนังสือยอดนิยม */}
        <section className="card print-plain min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink">หนังสือยอดนิยม</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                เรียงตามจำนวนครั้งที่ได้รับอนุมัติให้ยืม (สะสมทั้งหมด) พร้อมยอดภายในเดือน{monthLabel}
              </p>
            </div>
            <span className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          {popularBooks.length === 0 ? (
            <div className="p-5">
              <EmptyState
                compact
                icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
                title="ยังไม่มีข้อมูลการยืมสำหรับจัดอันดับ"
                description="เมื่อมีการอนุมัติการยืมหนังสือ หนังสือยอดนิยมจะแสดงที่นี่"
              />
            </div>
          ) : (
            <ol className="divide-y divide-line/70">
              {popularBooks.map((row, index) => (
                <li key={row.book.id} className="flex items-start gap-3 px-5 py-3.5 print-avoid-break">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold tabular-nums ${
                      index === 0
                        ? "bg-accent text-primary-deep"
                        : index < 3
                          ? "bg-primary text-white"
                          : "bg-primary-soft text-primary"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="relative hidden h-[68px] w-[51px] shrink-0 overflow-hidden rounded-md bg-primary-soft shadow-soft ring-1 ring-line sm:block">
                    <BookCover title={row.book.title} coverUrl={row.book.coverUrl} author={row.book.author} code={row.book.bookCode} category={row.book.category} compact />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-ink">
                          {row.book.title}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {row.book.author} · <span className="tabular-nums">{row.book.bookCode}</span> ·{" "}
                          {row.book.category}
                        </p>
                      </div>
                      <p className="shrink-0 text-right font-display text-lg font-bold leading-none tabular-nums text-primary">
                        {formatNumber(row.totalApproved)}
                        <span className="block text-[10px] font-medium text-ink-muted">ครั้ง</span>
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-primary-soft">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(8, Math.round((row.totalApproved / maxPopular) * 100))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-ink-muted">
                      <span>เดือนนี้ {formatNumber(row.inMonth)} ครั้ง</span>
                      <span>คืนแล้ว {formatNumber(row.totalReturned)}</span>
                      <span>กำลังยืม {formatNumber(row.onLoan)}</span>
                      <span>คงเหลือ {formatNumber(row.book.availableQty)}/{formatNumber(row.book.totalQty)} เล่ม</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* สรุปตามหมวดหมู่ + สถานะปัจจุบัน */}
        <div className="min-w-0 space-y-5">
          <section className="card print-plain overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-ink">การยืมแยกตามหมวดหมู่</h2>
                <p className="mt-0.5 text-xs text-ink-muted">เปรียบเทียบยอดภายในเดือนกับยอดสะสมทั้งหมด</p>
              </div>
              <span className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <FileBarChart className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            {categoryRows.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  compact
                  icon={<FileBarChart className="h-5 w-5" aria-hidden="true" />}
                  title="ยังไม่มีข้อมูลการยืม"
                  description="เมื่อมีการอนุมัติการยืมหนังสือ สถิติแยกตามหมวดหมู่จะแสดงที่นี่"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-canvas/80 text-xs text-ink-muted">
                      <th scope="col" className="px-5 py-2.5 font-semibold">หมวดหมู่</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-semibold">เดือนนี้</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-semibold">สะสม</th>
                      <th scope="col" className="px-5 py-2.5 font-semibold">สัดส่วนเดือนนี้</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {categoryRows.map((row) => {
                      const share = monthApprovedTotal > 0 ? Math.round((row.inMonth / monthApprovedTotal) * 100) : 0;
                      return (
                        <tr key={row.category}>
                          <td className="px-5 py-3 font-medium text-ink">{row.category}</td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-primary">
                            {formatNumber(row.inMonth)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                            {formatNumber(row.total)}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-primary-soft">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{
                                    width: `${Math.min(100, Math.round((row.inMonth / maxCategory) * 100))}%`,
                                  }}
                                />
                              </div>
                              <span className="w-9 text-right text-xs tabular-nums text-ink-muted">{share}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-canvas/60 text-xs font-semibold text-ink">
                      <td className="px-5 py-2.5">รวมทั้งหมด</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(monthApprovedTotal)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {formatNumber(categoryRows.reduce((sum, row) => sum + row.total, 0))}
                      </td>
                      <td className="px-5 py-2.5 tabular-nums text-ink-muted">
                        {monthApprovedTotal > 0 ? "100%" : "—"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <section className="card print-plain p-5">
            <h2 className="font-display text-base font-bold text-ink">สถานะปัจจุบัน ณ วันที่ออกรายงาน</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              ข้อมูล ณ วันที่ {formatThaiDate(generatedAt)} เวลา {formatThaiTime(generatedAt)} น.
            </p>
            <dl className="mt-3.5 grid grid-cols-2 gap-2.5 text-sm">
              <div className="rounded-lg bg-status-amber px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-status-amberText">
                  <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />
                  รออนุมัติ
                </dt>
                <dd className="mt-0.5 font-display text-xl font-bold tabular-nums text-status-amberText">
                  {formatNumber(pendingNow.length)} <span className="text-xs font-medium">รายการ</span>
                </dd>
              </div>
              <div className="rounded-lg bg-status-blue px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-status-blueText">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  กำลังยืมอยู่
                </dt>
                <dd className="mt-0.5 font-display text-xl font-bold tabular-nums text-status-blueText">
                  {formatNumber(activeNow.length)} <span className="text-xs font-medium">รายการ</span>
                </dd>
              </div>
              <div className="rounded-lg bg-status-red px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-status-redText">
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  เกินกำหนดคืน
                </dt>
                <dd className="mt-0.5 font-display text-xl font-bold tabular-nums text-status-redText">
                  {formatNumber(overdueNow.length)} <span className="text-xs font-medium">รายการ</span>
                </dd>
                {overdueEstimatedFine > 0 ? (
                  <p className="mt-0.5 text-[11px] text-status-redText">
                    ค่าปรับประมาณ <span className="font-semibold tabular-nums">{formatNumber(overdueEstimatedFine)}</span> บาท
                  </p>
                ) : null}
              </div>
              <div className="rounded-lg bg-status-green px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-status-greenText">
                  <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                  ค่าปรับสะสมทั้งหมด
                </dt>
                <dd className="mt-0.5 font-display text-xl font-bold tabular-nums text-status-greenText">
                  {formatNumber(finesAllTime)} <span className="text-xs font-medium">บาท</span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {/* รายการเคลื่อนไหวในเดือนที่เลือก */}
      <section className="card print-plain overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink">รายการเคลื่อนไหวประจำเดือน{monthLabel}</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              รายการที่มีการยื่นคำขอ อนุมัติ หรือรับคืนภายในเดือนที่เลือก จำนวน{" "}
              <span className="font-semibold tabular-nums text-ink">{formatNumber(monthActivity.length)}</span> รายการ
            </p>
          </div>
          <span className="no-print inline-flex shrink-0 items-center gap-1.5 rounded-full bg-status-red px-3 py-1.5 text-xs font-semibold text-status-redText">
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ไม่อนุมัติ {formatNumber(rejectedInMonth.length)} รายการ
          </span>
        </div>

        {monthActivity.length === 0 ? (
          <div className="p-5">
            <EmptyState
              compact
              icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
              title={`ไม่มีความเคลื่อนไหวในเดือน${monthLabel}`}
              description="ลองเลือกเดือนอื่นจากตัวเลือกด้านบน หรือกลับไปดูรายงานของเดือนปัจจุบัน"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-canvas/80 text-xs text-ink-muted">
                  <th scope="col" className="px-5 py-2.5 font-semibold">นักศึกษา</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">หนังสือ</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">วันที่ยืม</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">กำหนดคืน</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">วันที่คืน</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">ค่าปรับ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {monthActivity.map((record) => (
                  <tr key={record.id} className="align-top">
                    <td className="px-5 py-3">
                      <p className="font-medium leading-snug text-ink">{record.user.fullName}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
                        {record.user.studentId ?? "-"}
                        {record.user.department ? ` · ${record.user.department}` : ""}
                      </p>
                    </td>
                    <td className="max-w-[240px] px-3 py-3">
                      <p className="line-clamp-2 leading-snug text-ink">{record.book.title}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-ink-muted">{record.book.bookCode}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-ink">
                      {record.borrowDate ? formatThaiDate(record.borrowDate) : "—"}
                      <span className="mt-0.5 block text-[11px] text-ink-muted">
                        ยื่นคำขอ {formatThaiDateTime(record.createdAt)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-ink">
                      {record.dueDate ? formatThaiDate(record.dueDate) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-ink">
                      {record.returnedAt ? formatThaiDate(record.returnedAt) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-xs tabular-nums">
                      {record.status === "returned" ? (
                        record.fineAmount > 0 ? (
                          <span className="font-semibold text-status-redText">{formatNumber(record.fineAmount)} บาท</span>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ท้ายรายงานสำหรับพิมพ์ */}
      <footer className="hidden items-end justify-between gap-6 pt-6 text-xs text-ink print:flex">
        <div>
          <p>ออกรายงานโดยระบบยืม–คืนหนังสือออนไลน์ {LIBRARY_NAME}</p>
          <p className="mt-1">
            วันที่พิมพ์ {formatThaiDate(generatedAt)} เวลา {formatThaiTime(generatedAt)} น. · ปีการศึกษา {getCurrentBuddhistYear(generatedAt)}
          </p>
        </div>
        <div className="text-center">
          <p>ลงชื่อ ........................................................</p>
          <p className="mt-1">เจ้าหน้าที่ห้องสมุด / ผู้ดูแลระบบ</p>
        </div>
      </footer>

      <p className="no-print flex items-start gap-2 rounded-lg bg-primary-soft/60 px-4 py-3 text-xs leading-relaxed text-ink-muted">
        <Printer className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        กดปุ่ม “ส่งออก Excel/CSV” เพื่อดาวน์โหลดรายงานประจำเดือน{monthLabel} เป็นไฟล์ CSV (UTF-8 รองรับภาษาไทยใน Excel)
        หรือกดปุ่ม “พิมพ์รายงาน” เพื่อพิมพ์รายงานรูปแบบกระดาษ A4 โดยเมนูด้านข้าง ตัวกรอง และปุ่มต่าง ๆ จะถูกซ่อนอัตโนมัติเมื่อพิมพ์
      </p>
    </div>
  );
}
