import type { Prisma } from "@prisma/client";
import { BookOpen, Library, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { BooksGrid, type BooksGridBook } from "@/components/student/BooksGrid";
import { BooksSortSelect } from "@/components/student/BooksSortSelect";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_BOOK_SORT, parseBookSort, type BookSort } from "@/lib/book-sort";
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

/** จำนวนหนังสือที่แสดงต่อรอบ (โหลดเพิ่มครั้งละ 24 เล่ม) */
const PAGE_SIZE = 24;
const MAX_LIMIT = 600;

function bookOrderBy(sort: BookSort): Prisma.BookOrderByWithRelationInput[] {
  switch (sort) {
    case "newest":
      return [{ createdAt: "desc" }, { bookCode: "asc" }];
    case "title":
      return [{ title: "asc" }, { bookCode: "asc" }];
    case "available":
      return [{ availableQty: "desc" }, { bookCode: "asc" }];
    default:
      return [{ bookCode: "asc" }];
  }
}

function booksHref(params: {
  q?: string;
  category?: string;
  sort?: BookSort;
  limit?: number;
}): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  if (params.sort && params.sort !== DEFAULT_BOOK_SORT) search.set("sort", params.sort);
  if (params.limit && params.limit > PAGE_SIZE) search.set("limit", String(params.limit));
  const qs = search.toString();
  return qs ? `/books?${qs}` : "/books";
}

/** หน้าคลังหนังสือฝั่งนักศึกษา — ค้นหา กรองหมวดหมู่ เรียงลำดับ โหลดเพิ่ม และดูสถานะว่าง/หมด */
export default async function BooksPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    category?: string | string[];
    sort?: string | string[];
    limit?: string | string[];
  }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const rawSort = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  const rawLimit = Array.isArray(params.limit) ? params.limit[0] : params.limit;

  const q = (rawQ ?? "").trim().slice(0, 80);
  const category = (rawCategory ?? "").trim().slice(0, 80);
  const sort = parseBookSort(rawSort);
  const parsedLimit = Number.parseInt(rawLimit ?? "", 10);
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit > PAGE_SIZE ? Math.min(parsedLimit, MAX_LIMIT) : PAGE_SIZE;

  const where: Prisma.BookWhereInput = {};
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { author: { contains: q } },
      { bookCode: { contains: q } },
    ];
  }
  if (category) where.category = category;

  const [totalCount, books, availableCount, categoryRows, activeRecords, favoriteRows] = await Promise.all([
    prisma.book.count({ where }),
    prisma.book.findMany({ where, orderBy: bookOrderBy(sort), take: limit }),
    prisma.book.count({ where: { ...where, availableQty: { gt: 0 } } }),
    prisma.book.findMany({
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
    prisma.borrowRecord.findMany({
      where: { userId: user.id, status: { in: [...LIMIT_STATUSES] } },
      select: { bookId: true, status: true },
    }),
    prisma.favorite.findMany({
      where: { userId: user.id },
      select: { bookId: true },
    }),
  ]);

  const savedBookIds = new Set(favoriteRows.map((row) => row.bookId));
  const activeStatusByBook = new Map<number, "pending" | "borrowed" | "overdue">();
  for (const record of activeRecords) {
    if (record.status === "pending" || record.status === "borrowed" || record.status === "overdue") {
      activeStatusByBook.set(record.bookId, record.status);
    }
  }
  const activeCount = activeRecords.length;

  const gridBooks: BooksGridBook[] = books.map((book) => ({
    id: book.id,
    bookCode: book.bookCode,
    title: book.title,
    author: book.author,
    category: book.category,
    shelfLocation: book.shelfLocation,
    coverUrl: book.coverUrl,
    publisher: book.publisher,
    publishedYear: book.publishedYear,
    pages: book.pages,
    description: book.description,
    availableQty: book.availableQty,
    totalQty: book.totalQty,
    existingStatus: activeStatusByBook.get(book.id) ?? null,
    isSaved: savedBookIds.has(book.id),
  }));

  const categories = Array.from(new Set<string>([...CATEGORIES, ...categoryRows.map((row) => row.category)]));
  const outCount = totalCount - availableCount;
  const visibleCount = books.length;
  const remainingCount = Math.max(0, totalCount - visibleCount);
  const nextBatchCount = Math.min(PAGE_SIZE, remainingCount);
  const remainingQuota = Math.max(0, MAX_ACTIVE_BORROWS - activeCount);
  const quotaPercent = Math.min(100, Math.round((activeCount / MAX_ACTIVE_BORROWS) * 100));
  const hasFilter = Boolean(q || category || sort !== DEFAULT_BOOK_SORT);

  return (
    <div className="space-y-5">
      {/* ส่วนต้อนรับ + โควตาการยืม */}
      <section className="maroon-gradient relative overflow-hidden rounded-2xl border border-antique/30 p-5 text-[#FAF6F0] shadow-[0_14px_34px_-12px_rgba(11,6,4,0.45)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-antique/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-antique/35 bg-black/20 px-3 py-1 text-xs font-medium text-[#FAF6F0]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-antique text-[10px] font-bold text-[#0B0604]">
                {getInitials(user.fullName)}
              </span>
              สวัสดี, {user.fullName}
            </p>
            <h1 className="mt-3 font-display text-2xl font-bold leading-snug text-[#FAF6F0] sm:text-[28px]">
              คลังหนังสือห้องสมุด
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#DAD8DB]">
              ค้นหาหนังสือที่สนใจจากคลังของวิทยาลัยการอาชีพกันตัง แล้วส่งคำขอยืมได้ทันที
              ผู้ดูแลระบบจะตรวจสอบและอนุมัติคำขอของคุณ
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2 text-[11px] font-medium text-[#DAD8DB] sm:text-xs">
              <span className="rounded-full border border-parchment/25 bg-black/20 px-2.5 py-1">
                ยืมครั้งละ {LOAN_DAYS} วัน
              </span>
              <span className="rounded-full border border-parchment/25 bg-black/20 px-2.5 py-1">
                สูงสุด {MAX_ACTIVE_BORROWS} เล่ม/คน
              </span>
              <span className="rounded-full border border-parchment/25 bg-black/20 px-2.5 py-1">
                ค่าปรับ {FINE_PER_DAY} บาท/วัน เมื่อเกินกำหนด
              </span>
            </div>
          </div>

          <div className="w-full shrink-0 rounded-2xl border border-antique/30 bg-[#0B0604]/45 p-4 backdrop-blur-sm lg:w-72">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#D3C4B4]">โควตาการยืมของคุณ</span>
              <BookOpen className="h-4 w-4 text-antique" aria-hidden="true" />
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#FAF6F0]">
              {remainingQuota} <span className="text-sm font-medium text-[#A5A4A8]">/ {MAX_ACTIVE_BORROWS} เล่มคงเหลือ</span>
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full transition-all ${remainingQuota === 0 ? "bg-[#E29578]" : "bg-antique"}`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#DAD8DB]/85">
              ใช้ไปแล้ว {activeCount} รายการ (รวมคำขอที่รออนุมัติ)
              {remainingQuota === 0 ? " — ใช้โควตาครบแล้ว กรุณาคืนหนังสือก่อนยืมเพิ่ม" : ""}
            </p>
          </div>
        </div>
      </section>

      {/* ค้นหา + กรองหมวดหมู่ + เรียงลำดับ */}
      <section className="card p-4 sm:p-5">
        <form method="get" action="/books" className="flex flex-col gap-2.5 sm:flex-row">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          {sort !== DEFAULT_BOOK_SORT ? <input type="hidden" name="sort" value={sort} /> : null}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
              aria-hidden="true"
            />
            <input
              key={q}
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

        <div className="mt-3.5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-semibold text-ink-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              หมวดหมู่
            </span>
            <Link
              href={booksHref({ q, sort })}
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
                  href={booksHref({ q, category: item, sort })}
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

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden shrink-0 text-xs font-semibold text-ink-muted sm:inline">เรียงลำดับ</span>
            <BooksSortSelect q={q} category={category} sort={sort} />
          </div>
        </div>
      </section>

      {/* สรุปผลลัพธ์ + ตัวนับจำนวนที่แสดง */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-sm text-ink-muted">
        <p>
          พบหนังสือ <span className="font-semibold tabular-nums text-ink">{formatNumber(totalCount)}</span> รายการ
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="tabular-nums">
            ว่าง <span className="font-semibold text-status-greenText">{formatNumber(availableCount)}</span> รายการ · หมด{" "}
            <span className="font-semibold text-status-redText">{formatNumber(outCount)}</span> รายการ
          </p>
          <span aria-hidden="true" className="hidden h-3.5 w-px bg-line sm:block" />
          <p className="tabular-nums" data-testid="books-counter">
            แสดง <span className="font-semibold text-ink">{formatNumber(visibleCount)}</span> จาก{" "}
            <span className="font-semibold text-ink">{formatNumber(totalCount)}</span> รายการ
          </p>
        </div>
      </div>

      {/* Grid หนังสือ: 2 คอลัมน์บนมือถือ / 3 บนแท็บเล็ต / 4 บนคอมพิวเตอร์ */}
      {gridBooks.length === 0 ? (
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
        <>
          <BooksGrid books={gridBooks} inUseCount={activeCount} isStudent={user.role === "student"} />

          {remainingCount > 0 ? (
            <div className="flex flex-col items-center gap-2 pt-1">
              <Link
                href={booksHref({ q, category, sort, limit: visibleCount + PAGE_SIZE })}
                scroll={false}
                prefetch={false}
                className="btn-outline min-w-[240px] px-6"
                data-testid="load-more-books"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                โหลดเพิ่มอีก {formatNumber(nextBatchCount)} เล่ม
              </Link>
              <p className="text-xs tabular-nums text-ink-faint">
                แสดงแล้ว {formatNumber(visibleCount)} จาก {formatNumber(totalCount)} รายการ
              </p>
            </div>
          ) : totalCount > 0 ? (
            <p className="pt-1 text-center text-xs tabular-nums text-ink-faint">
              แสดงครบทั้งหมด {formatNumber(totalCount)} รายการแล้ว
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
