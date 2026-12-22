import {
  ArrowRight,
  BookOpen,
  Clock3,
  Flame,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookCover } from "@/components/BookCover";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { getCurrentUser } from "@/lib/auth";
import { formatNumber } from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "แนะนำ & ยอดนิยม",
};

/** จับคู่แผนกวิชาของนักศึกษากับหมวดหมู่หนังสือในคลัง */
function mapDepartmentToCategory(department: string | null | undefined): string {
  const dept = (department ?? "").trim();
  if (dept.includes("เทคโนโลยีธุรกิจดิจิทัล") || dept.includes("คอมพิวเตอร์") || dept.includes("ดิจิทัล")) {
    return "คอมพิวเตอร์และดิจิทัล";
  }
  if (dept.includes("ช่างยนต์") || dept.includes("ช่างไฟฟ้ากำลัง") || dept.includes("ช่าง")) {
    return "ช่างอุตสาหกรรม";
  }
  if (dept.includes("การบัญชี") || dept.includes("ธุรกิจค้าปลีก") || dept.includes("บัญชี") || dept.includes("การตลาด")) {
    return "บัญชีและการตลาด";
  }
  return "ความรู้ทั่วไป";
}

type ShelfBook = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  coverUrl: string | null;
  totalQty: number;
  availableQty: number;
  borrowCount?: number;
};

function BookShelfCard({
  book,
  badge,
  initialSaved = false,
}: {
  book: ShelfBook;
  badge?: string;
  initialSaved?: boolean;
}) {
  const isAvailable = book.availableQty > 0;
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#BC904F]/25 bg-surface shadow-[0_6px_20px_-10px_rgba(91,59,35,0.2)] transition duration-200 hover:-translate-y-1 hover:border-[#BC904F]/60 hover:shadow-[0_14px_28px_-12px_rgba(124,25,46,0.28)] dark:border-walnut/80 dark:bg-espresso/90">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br from-[#F7F1E8] to-[#EAE0D3] p-3 dark:from-[#261A15] dark:to-[#1B120E]">
        <Link href={`/books/${book.id}`} className="block h-full w-full">
          <BookCover
            title={book.title}
            author={book.author}
            code={book.bookCode}
            category={book.category}
            coverUrl={book.coverUrl}
            status={isAvailable ? "ว่าง" : "ถูกยืมหมด"}
            className="h-full w-full"
          />
        </Link>
        {badge ? (
          <span className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-[#BC904F]/40 bg-[#5B3B23]/90 px-2.5 py-1 text-[10px] font-semibold leading-none text-[#FAF6F0] shadow-sm backdrop-blur-sm">
            {badge}
          </span>
        ) : null}
        <FavoriteButton
          bookId={book.id}
          initialSaved={initialSaved}
          className="absolute bottom-2.5 right-2.5 z-20"
        />
      </div>

      <Link href={`/books/${book.id}`} className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#7C192E] dark:text-[#E2B86B]">
          <span className="truncate">{book.category}</span>
          <span className="shrink-0 tabular-nums text-ink-muted">{book.bookCode}</span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 min-h-[2.6em] text-sm font-semibold leading-snug text-ink transition group-hover:text-[#7C192E] dark:group-hover:text-[#E2B86B]">
          {book.title}
        </h3>

        <p className="mt-1 truncate text-xs leading-relaxed text-ink-muted">{book.author}</p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-parchment/70 pt-2.5 text-[11px] dark:border-walnut/60">
          <span className="tabular-nums text-ink-muted">
            คงเหลือ{" "}
            <strong
              className={
                isAvailable
                  ? "font-semibold text-[#5B3B23] dark:text-[#E2B86B]"
                  : "font-semibold text-[#991B1B] dark:text-rose-400"
              }
            >
              {formatNumber(book.availableQty)}
            </strong>
            /{formatNumber(book.totalQty)} เล่ม
          </span>
          {typeof book.borrowCount === "number" && book.borrowCount > 0 ? (
            <span className="rounded-full bg-[#7C192E]/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#7C192E] dark:bg-[#BC904F]/20 dark:text-[#E2B86B]">
              ยืม {formatNumber(book.borrowCount)} ครั้ง
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#7C192E] dark:text-[#E2B86B]">
              ดูรายละเอียด
              <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}

/** หน้าแนะนำ & ยอดนิยมฝั่งนักศึกษา (/discover) */
export default async function DiscoverPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const recommendedCategory = mapDepartmentToCategory(user.department);

  const [recommendedBooks, borrowGroups, newArrivalBooks, favoriteRows] = await Promise.all([
    prisma.book.findMany({
      where: { category: recommendedCategory },
      orderBy: [{ availableQty: "desc" }, { bookCode: "asc" }],
      take: 12,
      select: {
        id: true,
        bookCode: true,
        title: true,
        author: true,
        category: true,
        coverUrl: true,
        totalQty: true,
        availableQty: true,
      },
    }),
    prisma.borrowRecord.groupBy({
      by: ["bookId"],
      _count: { bookId: true },
      orderBy: { _count: { bookId: "desc" } },
      take: 12,
    }),
    prisma.book.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        bookCode: true,
        title: true,
        author: true,
        category: true,
        coverUrl: true,
        totalQty: true,
        availableQty: true,
      },
    }),
    prisma.favorite.findMany({
      where: { userId: user.id },
      select: { bookId: true },
    }),
  ]);

  const savedBookIds = new Set(favoriteRows.map((row) => row.bookId));

  let popularBooks: ShelfBook[] = [];
  let hasBorrowHistory = false;

  if (borrowGroups.length > 0) {
    hasBorrowHistory = true;
    const countMap = new Map(borrowGroups.map((g) => [g.bookId, g._count.bookId]));
    const ids = borrowGroups.map((g) => g.bookId);
    const books = await prisma.book.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        bookCode: true,
        title: true,
        author: true,
        category: true,
        coverUrl: true,
        totalQty: true,
        availableQty: true,
      },
    });
    popularBooks = books
      .map((book) => ({ ...book, borrowCount: countMap.get(book.id) ?? 0 }))
      .sort((a, b) => (b.borrowCount ?? 0) - (a.borrowCount ?? 0));
  } else {
    // หากยังไม่มีประวัติการยืม ให้แสดงหนังสือแนะนำจากคลังจริงแทน
    popularBooks = await prisma.book.findMany({
      where: { availableQty: { gt: 0 } },
      orderBy: { bookCode: "asc" },
      take: 12,
      select: {
        id: true,
        bookCode: true,
        title: true,
        author: true,
        category: true,
        coverUrl: true,
        totalQty: true,
        availableQty: true,
      },
    });
  }

  return (
    <div className="space-y-8">
      {/* Hero Banner สไตล์ Premium Book Reading App */}
      <section className="relative overflow-hidden rounded-2xl border border-[#BC904F]/40 bg-gradient-to-br from-[#7C192E] via-[#5B3B23] to-[#3B2415] p-6 text-[#FAF6F0] shadow-[0_18px_40px_-14px_rgba(91,59,35,0.55)] sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#BC904F]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#7C192E]/40 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#BC904F]/45 bg-black/25 px-3.5 py-1 text-xs font-semibold text-[#F4DFB4]">
              <Sparkles className="h-3.5 w-3.5 text-[#BC904F]" aria-hidden="true" />
              ชั้นหนังสือคัดพิเศษ · ห้องสมุดวิทยาลัยการอาชีพกันตัง
            </p>
            <h1 className="mt-3 font-display text-2xl font-bold leading-snug text-[#FAF6F0] sm:text-3xl">
              แนะนำ &amp; ยอดนิยม
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#EDE3D6]">
              คัดสรรหนังสือดีตรงตามสายวิชา{" "}
              <strong className="font-semibold text-[#F4DFB4]">
                {user.department || "ความรู้ทั่วไป"}
              </strong>{" "}
              พร้อมอันดับเล่มที่ถูกยืมบ่อยที่สุดและหนังสือเข้าใหม่ล่าสุดในคลัง
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href={`/books?category=${encodeURIComponent(recommendedCategory)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-[#BC904F]/60 bg-[#BC904F] px-4 py-2.5 text-sm font-semibold text-[#23150B] shadow-md transition hover:bg-[#CDA363]"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              ดูทั้งหมดในหมวดนี้
            </Link>
            <Link
              href="/books"
              className="inline-flex items-center gap-2 rounded-xl border border-[#FAF6F0]/30 bg-black/20 px-4 py-2.5 text-sm font-semibold text-[#FAF6F0] backdrop-blur-sm transition hover:bg-black/35"
            >
              ค้นหาทั้งคลัง
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ชั้นที่ 1: แนะนำตามแผนกของคุณ */}
      <section aria-labelledby="shelf-recommended" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#BC904F]/30 pb-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C192E] dark:text-[#E2B86B]">
              <GraduationCap className="h-4 w-4 text-[#BC904F]" aria-hidden="true" />
              {user.department || "นักศึกษา"} → หมวด {recommendedCategory}
            </p>
            <h2 id="shelf-recommended" className="mt-1 font-display text-xl font-bold leading-snug text-ink sm:text-2xl">
              แนะนำตามแผนกของคุณ
            </h2>
          </div>
          <Link
            href={`/books?category=${encodeURIComponent(recommendedCategory)}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#7C192E] transition hover:text-[#5B3B23] dark:text-[#E2B86B]"
          >
            ดูทั้งหมด
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {recommendedBooks.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {recommendedBooks.map((book) => (
              <BookShelfCard
                key={book.id}
                book={book}
                badge="แนะนำ"
                initialSaved={savedBookIds.has(book.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" aria-hidden="true" />}
            title="ยังไม่มีหนังสือในหมวดนี้"
            description="ลองดูหนังสือจากหมวดอื่นในคลังหนังสือทั้งหมด"
          />
        )}
      </section>

      {/* ชั้นที่ 2: ยืมบ่อยที่สุด */}
      <section aria-labelledby="shelf-popular" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#BC904F]/30 pb-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3B23] dark:text-[#E2B86B]">
              <Flame className="h-4 w-4 text-[#BC904F]" aria-hidden="true" />
              {hasBorrowHistory
                ? "จัดอันดับจากสถิติการยืมจริงในระบบ"
                : "หนังสือแนะนำพร้อมยืมจากคลังจริง"}
            </p>
            <h2 id="shelf-popular" className="mt-1 font-display text-xl font-bold leading-snug text-ink sm:text-2xl">
              ยืมบ่อยที่สุด
            </h2>
          </div>
          <Link
            href="/books"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#7C192E] transition hover:text-[#5B3B23] dark:text-[#E2B86B]"
          >
            คลังหนังสือทั้งหมด
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {popularBooks.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {popularBooks.map((book, index) => (
              <BookShelfCard
                key={book.id}
                book={book}
                badge={hasBorrowHistory ? `อันดับ ${index + 1}` : "แนะนำ"}
                initialSaved={savedBookIds.has(book.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Flame className="h-6 w-6" aria-hidden="true" />}
            title="ยังไม่มีรายการหนังสือ"
            description="กรุณาติดต่อบรรณารักษ์เพื่อเพิ่มหนังสือเข้าคลัง"
          />
        )}
      </section>

      {/* ชั้นที่ 3: หนังสือเข้าใหม่ */}
      <section aria-labelledby="shelf-new" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#BC904F]/30 pb-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3B23] dark:text-[#E2B86B]">
              <Clock3 className="h-4 w-4 text-[#BC904F]" aria-hidden="true" />
              อัปเดตล่าสุด 12 เล่ม
            </p>
            <h2 id="shelf-new" className="mt-1 font-display text-xl font-bold leading-snug text-ink sm:text-2xl">
              หนังสือเข้าใหม่
            </h2>
          </div>
          <span className="rounded-full border border-[#BC904F]/35 bg-[#BC904F]/10 px-3 py-1 text-xs font-semibold tabular-nums text-[#5B3B23] dark:text-[#E2B86B]">
            {formatNumber(newArrivalBooks.length)} เล่มล่าสุด
          </span>
        </div>

        {newArrivalBooks.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {newArrivalBooks.map((book) => (
              <BookShelfCard
                key={book.id}
                book={book}
                badge="เข้าใหม่"
                initialSaved={savedBookIds.has(book.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Clock3 className="h-6 w-6" aria-hidden="true" />}
            title="ยังไม่มีหนังสือเข้าใหม่"
            description="รายการหนังสือใหม่จะแสดงที่นี่เมื่อมีการเพิ่มเข้าระบบ"
          />
        )}
      </section>
    </div>
  );
}
