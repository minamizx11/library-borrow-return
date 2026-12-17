import type { Prisma } from "@prisma/client";
import { ArrowRight, BookOpen, Library, Search, SlidersHorizontal, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { EmptyState } from "@/components/EmptyState";
import { getCurrentUser } from "@/lib/auth";
import {
  CATEGORIES,
  FINE_PER_DAY,
  LIMIT_STATUSES,
  LOAN_DAYS,
  MAX_ACTIVE_BORROWS,
} from "@/lib/constants";
import { formatNumber } from "@/lib/date";
import { getInitials } from "@/lib/mask";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "คลังหนังสือ",
};

function booksHref(params: { q?: string; category?: string }): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  const qs = search.toString();
  return qs ? `/books?${qs}` : "/books";
}

/** หน้าคลังหนังสือฝั่งนักศึกษา — ค้นหา กรองหมวดหมู่ ดูสถานะว่าง/หมด และจำนวนคงเหลือ */
export default async function BooksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; category?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const q = (rawQ ?? "").trim().slice(0, 80);
  const category = (rawCategory ?? "").trim().slice(0, 80);

  const where: Prisma.BookWhereInput = {};
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { author: { contains: q } },
      { bookCode: { contains: q } },
    ];
  }
  if (category) where.category = category;

  const [books, categoryRows, activeCount] = await Promise.all([
    prisma.book.findMany({ where, orderBy: { bookCode: "asc" } }),
    prisma.book.findMany({
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
    prisma.borrowRecord.count({
      where: { userId: user.id, status: { in: [...LIMIT_STATUSES] } },
    }),
  ]);

  const categories = Array.from(new Set<string>([...CATEGORIES, ...categoryRows.map((row) => row.category)]));
  const availableCount = books.filter((book) => book.availableQty > 0).length;
  const outCount = books.length - availableCount;
  const remainingQuota = Math.max(0, MAX_ACTIVE_BORROWS - activeCount);
  const quotaPercent = Math.min(100, Math.round((activeCount / MAX_ACTIVE_BORROWS) * 100));
  const hasFilter = Boolean(q || category);

  return (
    <div className="space-y-5">
      {/* ส่วนต้อนรับ + โควตาการยืม */}
      <section className="maroon-gradient relative overflow-hidden rounded-2xl p-5 text-white shadow-maroon sm:p-6">
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/15">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-primary-deep">
                {getInitials(user.fullName)}
              </span>
              สวัสดี, {user.fullName}
            </p>
            <h1 className="mt-3 font-display text-2xl font-bold leading-snug sm:text-[28px]">
              คลังหนังสือห้องสมุด
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/80">
              ค้นหาหนังสือที่สนใจจากคลังของวิทยาลัยการอาชีพกันตัง แล้วส่งคำขอยืมได้ทันที
              ผู้ดูแลระบบจะตรวจสอบและอนุมัติคำขอของคุณ
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2 text-[11px] font-medium text-white/85 sm:text-xs">
              <span className="rounded-full bg-white/10 px-2.5 py-1 ring-1 ring-white/10">
                ยืมครั้งละ {LOAN_DAYS} วัน
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 ring-1 ring-white/10">
                สูงสุด {MAX_ACTIVE_BORROWS} เล่ม/คน
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 ring-1 ring-white/10">
                ค่าปรับ {FINE_PER_DAY} บาท/วัน เมื่อเกินกำหนด
              </span>
            </div>
          </div>

          <div className="w-full shrink-0 rounded-2xl border border-white/15 bg-white/10 p-4 lg:w-72">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-white/75">โควตาการยืมของคุณ</span>
              <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums">
              {remainingQuota} <span className="text-sm font-medium text-white/70">/ {MAX_ACTIVE_BORROWS} เล่มคงเหลือ</span>
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full transition-all ${remainingQuota === 0 ? "bg-[#FCA5A5]" : "bg-accent"}`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-white/70">
              ใช้ไปแล้ว {activeCount} รายการ (รวมคำขอที่รออนุมัติ)
              {remainingQuota === 0 ? " — ใช้โควตาครบแล้ว กรุณาคืนหนังสือก่อนยืมเพิ่ม" : ""}
            </p>
          </div>
        </div>
      </section>

      {/* ค้นหา + กรองหมวดหมู่ */}
      <section className="card p-4 sm:p-5">
        <form method="get" action="/books" className="flex flex-col gap-2.5 sm:flex-row">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={q}
              maxLength={80}
              placeholder="ค้นหาชื่อหนังสือ ผู้แต่ง หรือรหัสหนังสือ..."
              aria-label="ค้นหาหนังสือ"
              className="field-input pl-11"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1 sm:flex-none sm:px-6">
              <Search className="h-4 w-4" aria-hidden="true" />
              ค้นหา
            </button>
            {hasFilter ? (
              <Link href="/books" className="btn-outline flex-1 sm:flex-none">
                <X className="h-4 w-4" aria-hidden="true" />
                ล้างตัวกรอง
              </Link>
            ) : null}
          </div>
        </form>

        <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-semibold text-ink-muted">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            หมวดหมู่
          </span>
          <Link
            href={booksHref({ q })}
            aria-current={!category ? "true" : undefined}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              !category
                ? "bg-primary text-white shadow-maroon"
                : "border border-line bg-white text-ink-muted hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
            }`}
          >
            ทั้งหมด
          </Link>
          {categories.map((item) => {
            const active = category === item;
            return (
              <Link
                key={item}
                href={booksHref({ q, category: item })}
                aria-current={active ? "true" : undefined}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-primary text-white shadow-maroon"
                    : "border border-line bg-white text-ink-muted hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                }`}
              >
                {item}
              </Link>
            );
          })}
        </div>
      </section>

      {/* สรุปผลลัพธ์ */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
        <p>
          พบหนังสือ <span className="font-semibold tabular-nums text-ink">{formatNumber(books.length)}</span> รายการ
          {category ? (
            <>
              {" "}
              ในหมวด <span className="font-semibold text-primary">{category}</span>
            </>
          ) : null}
          {q ? (
            <>
              {" "}
              สำหรับคำค้น “<span className="font-semibold text-ink">{q}</span>”
            </>
          ) : null}
        </p>
        <p className="tabular-nums">
          ว่าง <span className="font-semibold text-status-greenText">{formatNumber(availableCount)}</span> รายการ · หมด{" "}
          <span className="font-semibold text-status-redText">{formatNumber(outCount)}</span> รายการ
        </p>
      </div>

      {/* Grid หนังสือ: 2 คอลัมน์บนมือถือ / 3 บนแท็บเล็ต / 4 บนคอมพิวเตอร์ */}
      {books.length === 0 ? (
        <EmptyState
          icon={<Library className="h-6 w-6" aria-hidden="true" />}
          title="ไม่พบหนังสือตามเงื่อนไขที่ค้นหา"
          description="ลองค้นหาด้วยคำอื่น หรือล้างตัวกรองหมวดหมู่เพื่อดูหนังสือทั้งหมดในคลัง"
          action={
            <Link href="/books" className="btn-primary">
              <X className="h-4 w-4" aria-hidden="true" />
              ล้างตัวกรองทั้งหมด
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {books.map((book) => {
            const isAvailable = book.availableQty > 0;
            return (
              <Link
                key={book.id}
                href={`/books/${book.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-card transition duration-200 hover:-translate-y-1 hover:border-primary/20 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-primary-soft">
                  <BookCover
                    title={book.title}
                    coverUrl={book.coverUrl}
                    author={book.author}
                    code={book.bookCode}
                    category={book.category}
                    status={isAvailable ? "ว่าง" : "หมด"}
                  />
                </div>
                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  <h2 className="line-clamp-2 min-h-[2.6em] font-display text-sm font-semibold leading-snug text-ink transition group-hover:text-primary sm:text-[15px]">
                    {book.title}
                  </h2>
                  <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{book.author}</p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">รหัส {book.bookCode}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isAvailable ? "text-status-greenText" : "text-status-redText"
                      }`}
                    >
                      {isAvailable ? `เหลือ ${book.availableQty} เล่ม` : "หมดชั่วคราว"}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-white">
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
