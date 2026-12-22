import {
  BookOpen,
  CircleAlert,
  CircleCheck,
  Clock,
  History,
  Hourglass,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { RenewBorrowControl } from "@/components/student/RenewBorrowControl";
import { getCurrentUser } from "@/lib/auth";
import { getOverdueDays } from "@/lib/borrow";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { FINE_PER_DAY, MAX_ACTIVE_BORROWS, LOAN_DAYS } from "@/lib/constants";
import { calendarDaysBetween, formatNumber, formatThaiDate, formatThaiDateTime } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { getLibrarySettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "การยืมของฉัน",
};

/** หน้าประวัติการยืม–คืนของฉัน: วันครบกำหนด สถานะ และค่าปรับอัตโนมัติ */
export default async function MyBorrowsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  await syncOverdueRecords();
  const settings = await getLibrarySettings();

  const params = await searchParams;
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;

  const records = await prisma.borrowRecord.findMany({
    where: { userId: user.id },
    include: { user: true, book: true, approver: true },
    orderBy: [{ createdAt: "desc" }],
  });

  const now = new Date();
  const items = records.map((record) => {
    const isReturned = record.status === "returned";
    const isOverdue = record.status === "overdue";
    const daysOverdueNow = getOverdueDays(record.dueDate, now);
    const returnedLateDays =
      isReturned && record.dueDate && record.returnedAt
        ? Math.max(0, calendarDaysBetween(record.returnedAt, record.dueDate))
        : 0;
    return {
      id: record.id,
      status: record.status,
      createdAt: record.createdAt,
      borrowDate: record.borrowDate,
      dueDate: record.dueDate,
      returnedAt: record.returnedAt,
      fineAmount: isReturned ? record.fineAmount : 0,
      fineStatus: record.fineStatus,
      renewCount: record.renewCount,
      renewedAt: record.renewedAt,
      note: record.note,
      overdueDays: isReturned ? returnedLateDays : isOverdue ? daysOverdueNow : 0,
      estimatedFine: isOverdue ? daysOverdueNow * FINE_PER_DAY : 0,
      book: record.book,
    };
  });

  const activeFilter = ["pending", "borrowed", "overdue", "returned"].includes(rawStatus ?? "")
    ? (rawStatus as "pending" | "borrowed" | "overdue" | "returned")
    : "all";
  const filteredItems = activeFilter === "all" ? items : items.filter((item) => item.status === activeFilter);

  const pendingCount = items.filter((item) => item.status === "pending").length;
  const borrowedCount = items.filter((item) => item.status === "borrowed").length;
  const overdueItems = items.filter((item) => item.status === "overdue");
  const returnedItems = items.filter((item) => item.status === "returned");
  const returnedFineTotal = returnedItems.reduce((sum, item) => sum + item.fineAmount, 0);
  const estimatedOverdueFine = overdueItems.reduce((sum, item) => sum + item.estimatedFine, 0);

  const stats = [
    {
      key: "pending",
      label: "รออนุมัติ",
      value: pendingCount,
      hint: "อยู่ระหว่างตรวจสอบ",
      icon: Hourglass,
      tone: "bg-status-amber text-status-amberText",
    },
    {
      key: "borrowed",
      label: "กำลังยืม",
      value: borrowedCount,
      hint: "ยังไม่เกินกำหนด",
      icon: BookOpen,
      tone: "bg-status-blue text-status-blueText",
    },
    {
      key: "overdue",
      label: "เกินกำหนด",
      value: overdueItems.length,
      hint: "ต้องคืนโดยเร็ว",
      icon: CircleAlert,
      tone: "bg-status-red text-status-redText",
    },
    {
      key: "returned",
      label: "คืนแล้ว",
      value: returnedItems.length,
      hint: `ค่าปรับสะสม ${formatNumber(returnedFineTotal)} บาท`,
      icon: CircleCheck,
      tone: "bg-status-green text-status-greenText",
    },
  ];

  return (
    <div className="-mx-4 -my-6 min-h-[calc(100dvh-8rem)] bg-canvas px-4 py-6 sm:-mx-6 sm:-my-8 sm:px-6 lg:-mx-8 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">การยืม–คืนของฉัน</h1>
          <p className="page-subtitle">
            ติดตามสถานะคำขอยืม วันครบกำหนดคืน และค่าปรับของหนังสือทุกเล่มที่คุณยืม
          </p>
        </div>
        <Link href="/books" className="btn-primary w-full sm:w-auto">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          ไปเลือกหนังสือ
        </Link>
      </header>

      {/* สรุปสถานะ */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.key}
            href={stat.key === "returned" ? "?status=returned" : `?status=${stat.key}`}
            aria-current={activeFilter === stat.key ? "page" : undefined}
            className={`relative overflow-hidden rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
              activeFilter === stat.key
                ? "border-primary/30 bg-white shadow-[0_2px_12px_-3px_rgba(68,16,29,0.12)] ring-1 ring-primary/10"
                : "border-stone-200/80 bg-white shadow-[0_2px_12px_-3px_rgba(68,16,29,0.08)]"
            }`}
          >
            <span className={`absolute inset-x-0 top-0 h-1 ${stat.tone.split(" ")[0]}`} aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
                <p className="mt-1 font-display text-3xl font-bold leading-none tabular-nums text-ink">{formatNumber(stat.value)}</p>
              </div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${stat.tone}`}>
                <stat.icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">{stat.hint}</p>
          </Link>
        ))}
      </section>

      <nav aria-label="กรองสถานะการยืม" className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { key: "all", label: "ทั้งหมด" },
          { key: "pending", label: "รออนุมัติ" },
          { key: "borrowed", label: "กำลังยืม" },
          { key: "overdue", label: "เกินกำหนด" },
          { key: "returned", label: "คืนแล้ว" },
        ].map((filter) => (
          <Link
            key={filter.key}
            href={filter.key === "all" ? "/my-borrows" : `?status=${filter.key}`}
            aria-current={activeFilter === filter.key ? "page" : undefined}
            className={`min-h-11 shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold transition-all duration-200 ${
              activeFilter === filter.key
                ? "border-primary/30 bg-primary text-white shadow-[0_6px_14px_-8px_rgba(124,25,46,0.55)]"
                : "border-stone-200/80 bg-white text-ink-muted hover:border-primary/25 hover:text-primary"
            }`}
          >
            {filter.label}
          </Link>
        ))}
      </nav>

      {overdueItems.length > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-status-red px-4 py-3.5 text-sm leading-relaxed text-status-redText"
        >
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>
            คุณมีหนังสือเกินกำหนดคืน <span className="font-bold">{overdueItems.length} รายการ</span> ค่าปรับประมาณ{" "}
            <span className="font-bold tabular-nums">{formatNumber(estimatedOverdueFine)} บาท</span>{" "}
            (อัตรา {FINE_PER_DAY} บาท/เล่ม/วัน) กรุณานำหนังสือมาคืนที่ห้องสมุดโดยเร็วที่สุด
          </p>
        </div>
      ) : null}

      <p className="flex items-start gap-2 rounded-xl border border-[#7C192E]/15 border-l-4 border-l-primary bg-[#7C192E]/[0.04] px-4 py-3 text-xs leading-relaxed text-ink-muted">
        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        กติกาห้องสมุด: ยืมหนังสือพร้อมกันได้สูงสุด {MAX_ACTIVE_BORROWS} เล่ม (นับรวมรายการที่รออนุมัติ) ·
        ยืมได้ครั้งละ {LOAN_DAYS} วันนับจากวันอนุมัติ · ค่าปรับคืนช้า {FINE_PER_DAY} บาท/เล่ม/วัน
        โดยระบบคำนวณอัตโนมัติเมื่อผู้ดูแลระบบบันทึกรับคืน
      </p>

      {/* รายการยืม–คืน */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden="true" />}
          title="ยังไม่มีประวัติการยืม–คืน"
          description="เมื่อคุณส่งคำขอยืมหนังสือ รายการและสถานะจะแสดงที่นี่ พร้อมวันครบกำหนดคืนและค่าปรับอัตโนมัติ"
          action={
            <Link href="/books" className="btn-primary">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              เริ่มค้นหาหนังสือ
            </Link>
          }
        />
      ) : (
        <section aria-label="รายการยืม–คืนทั้งหมด" className="space-y-3.5">
          {filteredItems.map((item) => {
            const isOverdue = item.status === "overdue";
            const statusEdge =
              item.status === "pending"
                ? "border-l-[#D9A441]"
                : item.status === "borrowed"
                  ? "border-l-[#3B82A0]"
                  : item.status === "overdue"
                    ? "border-l-[#991B1B]"
                    : item.status === "rejected"
                      ? "border-l-[#991B1B]"
                      : "border-l-[#166534]";
            return (
              <article
                key={item.id}
                className={`rounded-2xl border border-l-4 border-line/70 bg-surface p-4 shadow-[0_2px_12px_-3px_rgba(68,16,29,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${statusEdge}`}
              >
                <div className="flex flex-col gap-4 sm:flex-row">
                  <Link
                    href={`/books/${item.book.id}`}
                    aria-label={`ดูรายละเอียดหนังสือ ${item.book.title}`}
                    className="relative block h-[104px] w-[78px] shrink-0 overflow-hidden rounded-lg bg-primary-soft shadow-soft ring-1 ring-line"
                  >
                    <BookCover
                      title={item.book.title}
                      coverUrl={item.book.coverUrl}
                      author={item.book.author}
                      code={item.book.bookCode}
                      category={item.book.category}
                      variant="compact"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/books/${item.book.id}`}
                          className="font-display text-[15px] font-semibold leading-snug text-ink transition hover:text-primary sm:text-base"
                        >
                          {item.book.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {item.book.author} · <span className="tabular-nums">{item.book.bookCode}</span> ·{" "}
                          {item.book.category}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-line/60 bg-canvas/80 px-4 py-3 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-ink-muted">ยื่นคำขอเมื่อ</dt>
                        <dd className="mt-0.5 tabular-nums font-medium text-ink">{formatThaiDateTime(item.createdAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">วันที่ยืม</dt>
                        <dd className="mt-0.5 tabular-nums font-medium text-ink">
                          {item.borrowDate ? formatThaiDate(item.borrowDate) : "รออนุมัติ"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">กำหนดคืน</dt>
                        <dd
                          className={`mt-0.5 tabular-nums font-semibold ${
                            isOverdue ? "text-status-redText" : "text-ink"
                          }`}
                        >
                          {item.dueDate ? formatThaiDate(item.dueDate) : "-"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">วันที่คืน</dt>
                        <dd className="mt-0.5 tabular-nums font-medium text-ink">
                          {item.returnedAt ? formatThaiDate(item.returnedAt) : "-"}
                        </dd>
                      </div>
                    </dl>

                    {/* แสดงค่าปรับ / หมายเหตุตามสถานะ */}
                    <div className="mt-3.5">
                      {item.status === "returned" ? (
                        item.fineAmount > 0 ? (
                          <p className="inline-flex items-start gap-1.5 rounded-xl border border-red-200/80 bg-status-red px-3 py-2 text-xs font-medium leading-relaxed text-status-redText">
                            <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              ค่าปรับ <span className="font-bold tabular-nums">{formatNumber(item.fineAmount)} บาท</span>
                              {item.overdueDays > 0 ? ` (คืนเกินกำหนด ${item.overdueDays} วัน)` : ""}
                              <span className="ml-2 rounded-full border border-red-200 bg-white/70 px-2 py-0.5 text-[10px]">
                                {item.fineStatus === "paid" ? "ชำระแล้ว" : item.fineStatus === "waived" ? "ยกเว้นค่าปรับ" : "ค้างชำระ"}
                              </span>
                            </span>
                          </p>
                        ) : (
                          <p className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/70 bg-status-green px-3 py-2 text-xs font-medium text-status-greenText">
                            <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            คืนตรงตามกำหนด ไม่มีค่าปรับ
                          </p>
                        )
                      ) : null}

                      {isOverdue ? (
                        <p className="inline-flex items-start gap-1.5 rounded-lg bg-status-red px-3 py-2 text-xs font-medium leading-relaxed text-status-redText">
                          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            เกินกำหนด {item.overdueDays} วัน · ค่าปรับประมาณ{" "}
                            <span className="font-bold tabular-nums">{formatNumber(item.estimatedFine)} บาท</span>{" "}
                            (คิดวันละ {FINE_PER_DAY} บาท)
                          </span>
                        </p>
                      ) : null}

                      {item.status === "borrowed" ? (
                        <p className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200/70 bg-status-blue px-3 py-2 text-xs font-medium text-status-blueText">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          กำลังยืมอยู่{items.length > 0 ? " · กรุณาคืนภายในวันครบกำหนด" : ""}
                        </p>
                      ) : null}

                      <RenewBorrowControl
                        recordId={item.id}
                        bookTitle={item.book.title}
                        dueDateIso={item.dueDate ? item.dueDate.toISOString() : null}
                        dueDateLabel={item.dueDate ? formatThaiDate(item.dueDate, "long") : "-"}
                        renewDays={settings.borrowDays}
                        renewCount={item.renewCount}
                        status={item.status}
                      />

                      {item.status === "pending" ? (
                        <p className="inline-flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-status-amber px-3 py-2 text-xs font-medium leading-relaxed text-status-amberText">
                          <Hourglass className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          คำขอยืมอยู่ระหว่างรอผู้ดูแลระบบตรวจสอบและอนุมัติ ยังไม่มีการตัดสต็อกจนกว่าจะได้รับอนุมัติ
                        </p>
                      ) : null}

                      {item.status === "rejected" ? (
                        <p className="inline-flex items-start gap-1.5 rounded-lg bg-status-red px-3 py-2 text-xs font-medium leading-relaxed text-status-redText">
                          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>ไม่ได้รับอนุมัติ{item.note ? ` · เหตุผล: ${item.note}` : ""}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
      </div>
    </div>
  );
}
