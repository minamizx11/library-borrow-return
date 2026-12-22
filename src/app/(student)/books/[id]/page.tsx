import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Hash,
  Info,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { BorrowButton } from "@/components/BorrowButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { getCurrentUser } from "@/lib/auth";
import { syncOverdueRecords } from "@/lib/borrow-server";
import {
  FINE_PER_DAY,
  LIMIT_STATUSES,
  LOAN_DAYS,
  MAX_ACTIVE_BORROWS,
} from "@/lib/constants";
import { formatNumber, formatThaiDate } from "@/lib/date";
import { prisma } from "@/lib/prisma";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const bookId = Number(id);
  if (!Number.isInteger(bookId) || bookId <= 0) return { title: "รายละเอียดหนังสือ" };
  const book = await prisma.book.findUnique({ where: { id: bookId }, select: { title: true } });
  return { title: book?.title ?? "ไม่พบหนังสือ" };
}

/** หน้ารายละเอียดหนังสือ และปุ่มส่งคำขอยืม */
export default async function BookDetailPage({ params }: PageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const bookId = Number(id);
  if (!Number.isInteger(bookId) || bookId <= 0) notFound();

  await syncOverdueRecords();
  const book = await prisma.book.findUnique({ where: { id: bookId } });
  if (!book) notFound();

  const [activeRecords, favorite] = await Promise.all([
    prisma.borrowRecord.findMany({
      where: { userId: user.id, status: { in: [...LIMIT_STATUSES] } },
      select: { bookId: true, status: true, dueDate: true },
    }),
    prisma.favorite.findUnique({
      where: { userId_bookId: { userId: user.id, bookId: book.id } },
      select: { id: true },
    }),
  ]);
  const isSaved = Boolean(favorite);
  const activeCount = activeRecords.length;
  const existing = activeRecords.find((record) => record.bookId === book.id);
  const isStudent = user.role === "student";
  const isAvailable = book.availableQty > 0;
  const remainingQuota = Math.max(0, MAX_ACTIVE_BORROWS - activeCount);

  let disabledReason = "";
  if (!isStudent) {
    disabledReason = "เฉพาะนักศึกษาเท่านั้นที่ส่งคำขอยืมผ่านหน้านี้ได้ ผู้ดูแลระบบสามารถบันทึกการยืมหน้าร้านได้ที่เมนูจัดการยืม–คืน";
  } else if (!isAvailable) {
    disabledReason = "หนังสือเล่มนี้หมดสต็อกในขณะนี้ กรุณาเลือกหนังสือเล่มอื่นหรือกลับมาตรวจสอบภายหลัง";
  } else if (existing) {
    disabledReason =
      existing.status === "pending"
        ? "คุณได้ส่งคำขอยืมหนังสือเล่มนี้แล้ว อยู่ระหว่างรอผู้ดูแลระบบตรวจสอบและอนุมัติ"
        : "คุณกำลังยืมหนังสือเล่มนี้อยู่ กรุณาดูวันครบกำหนดได้ที่หน้าการยืมของฉัน";
  } else if (activeCount >= MAX_ACTIVE_BORROWS) {
    disabledReason = `คุณใช้โควตายืมครบ ${MAX_ACTIVE_BORROWS} เล่มแล้ว (รวมรายการที่รออนุมัติ) กรุณาคืนหนังสือก่อนจึงจะยืมเล่มใหม่ได้`;
  }
  const disabled = disabledReason.length > 0;

  return (
    <div className="space-y-5">
      <nav aria-label="เส้นทางนำทาง">
        <Link
          href="/books"
          className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-ink-muted transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          กลับหน้าคลังหนังสือ
        </Link>
      </nav>

      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-7">
        {/* คอลัมน์ซ้าย: ปกหนังสือ + สถานะสต็อก */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-xl border border-line/70 bg-white p-3 shadow-card">
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-primary-soft">
              <BookCover
                title={book.title}
                coverUrl={book.coverUrl}
                author={book.author}
                code={book.bookCode}
                category={book.category}
                status={isAvailable ? "ว่าง" : "หมด"}
              />
            </div>
          </div>

          <div className="card p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-primary-soft/70 p-3">
                <p className="text-xs text-ink-muted">จำนวนคงเหลือ</p>
                <p
                  className={`mt-1 font-display text-2xl font-bold tabular-nums ${
                    isAvailable ? "text-primary" : "text-status-redText"
                  }`}
                >
                  {formatNumber(book.availableQty)}
                  <span className="ml-1 text-xs font-medium text-ink-muted">/ {formatNumber(book.totalQty)} เล่ม</span>
                </p>
              </div>
              <div className="rounded-lg bg-canvas p-3">
                <p className="text-xs text-ink-muted">ตำแหน่งชั้นวาง</p>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold leading-snug text-ink">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-dark" aria-hidden="true" />
                  {book.shelfLocation}
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* คอลัมน์ขวา: รายละเอียดหนังสือ + กล่องส่งคำขอยืม */}
        <div className="min-w-0 space-y-5">
          <header className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {book.category}
              </span>
              {isStudent ? (
                <FavoriteButton bookId={book.id} initialSaved={isSaved} variant="pill" />
              ) : null}
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold leading-snug text-ink sm:text-[28px]">
              {book.title}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted sm:text-[15px]">
              <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              ผู้แต่ง: <span className="font-medium text-ink">{book.author}</span>
            </p>

            <div className="mt-5 border-t border-line/70 pt-4">
              <h2 className="font-display text-sm font-semibold text-ink">รายละเอียดหนังสือ</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">{book.description}</p>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-2.5 border-t border-line/70 pt-4 text-sm sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3.5 py-2.5">
                <dt className="flex items-center gap-2 text-ink-muted">
                  <Hash className="h-4 w-4 text-primary" aria-hidden="true" />
                  รหัสหนังสือ
                </dt>
                <dd className="font-semibold tabular-nums text-ink">{book.bookCode}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3.5 py-2.5">
                <dt className="flex items-center gap-2 text-ink-muted">
                  <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
                  ปีที่พิมพ์
                </dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {book.publishedYear ? `พ.ศ. ${book.publishedYear}` : "-"}
                </dd>
              </div>
              {book.publisher ? (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3.5 py-2.5">
                  <dt className="text-ink-muted">สำนักพิมพ์</dt>
                  <dd className="text-right font-medium text-ink">{book.publisher}</dd>
                </div>
              ) : null}
              {book.pages ? (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3.5 py-2.5">
                  <dt className="text-ink-muted">จำนวนหน้า</dt>
                  <dd className="font-semibold tabular-nums text-ink">{formatNumber(book.pages)} หน้า</dd>
                </div>
              ) : null}
            </dl>
          </header>

          {/* กล่องส่งคำขอยืม */}
          <section className="card border-primary/15 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-ink">ยืมหนังสือเล่มนี้</h2>
              {isStudent ? (
                <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold tabular-nums text-primary">
                  โควตาคงเหลือ {remainingQuota} / {MAX_ACTIVE_BORROWS} เล่ม
                </span>
              ) : null}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="flex items-start gap-2.5 rounded-lg border border-line/70 bg-canvas/70 p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-ink">หนังสือพร้อมให้ยืม</p>
                  <p className="text-ink-muted">ต้องมีจำนวนคงเหลือมากกว่า 0 เล่ม</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-line/70 bg-canvas/70 p-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-ink">ยืมได้ครั้งละ {LOAN_DAYS} วัน</p>
                  <p className="text-ink-muted">นับจากวันที่ผู้ดูแลระบบอนุมัติคำขอ</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-line/70 bg-canvas/70 p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-ink">สูงสุด {MAX_ACTIVE_BORROWS} เล่ม/คน</p>
                  <p className="text-ink-muted">
                    ค่าปรับ {FINE_PER_DAY} บาท/วัน หากคืนเกินกำหนด
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5">
              {isStudent ? (
                <BorrowButton
                  bookId={book.id}
                  disabled={disabled}
                  disabledReason={disabledReason}
                  alreadyRequested={Boolean(existing)}
                />
              ) : (
                <>
                  <button type="button" disabled className="btn-primary w-full py-3">
                    เฉพาะนักศึกษาเท่านั้นที่ส่งคำขอยืมได้
                  </button>
                  <p className="mt-2.5 rounded-lg bg-status-blue/60 px-3 py-2 text-xs leading-relaxed text-status-blueText">
                    {disabledReason}
                  </p>
                </>
              )}
            </div>

            {existing && existing.dueDate && existing.status !== "pending" ? (
              <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-status-blue/60 px-3 py-2 text-xs font-medium text-status-blueText">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                กำหนดคืนหนังสือเล่มนี้ภายในวันที่ {formatThaiDate(existing.dueDate)}
              </p>
            ) : null}

            <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-faint">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              การยืมทุกครั้งต้องได้รับอนุมัติจากผู้ดูแลระบบ และระบบจะตัดจำนวนหนังสือคงเหลืออัตโนมัติเมื่ออนุมัติ
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
