import { ArrowRight, Bookmark, BookOpen } from "lucide-react";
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
  title: "รายการที่บันทึก",
};

/** หน้ารายการหนังสือที่นักศึกษาบันทึกไว้ (/favorites) */
export default async function FavoritesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const favorites = await prisma.favorite.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      book: {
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
      },
    },
  });

  return (
    <div className="space-y-6">
      <section className="maroon-gradient relative overflow-hidden rounded-2xl border border-[#BC904F]/35 p-5 text-[#FAF6F0] shadow-[0_14px_34px_-12px_rgba(11,6,4,0.45)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#BC904F]/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#BC904F]/40 bg-black/20 px-3 py-1 text-xs font-semibold text-[#F4DFB4]">
              <Bookmark className="h-3.5 w-3.5 fill-[#BC904F] text-[#BC904F]" aria-hidden="true" />
              ชั้นหนังสือส่วนตัว
            </p>
            <h1 className="mt-2.5 font-display text-2xl font-bold leading-snug text-[#FAF6F0] sm:text-[28px]">
              รายการที่บันทึก
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-[#DAD8DB]">
              รวมหนังสือที่คุณกดบุ๊กมาร์กไว้เพื่อกลับมาดูรายละเอียดหรือส่งคำขอยืมได้สะดวก
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="rounded-xl border border-[#BC904F]/35 bg-black/20 px-4 py-2.5 text-center backdrop-blur-sm">
              <span className="block text-[11px] text-[#EDE3D6]">บันทึกไว้ทั้งหมด</span>
              <span className="block text-2xl font-bold tabular-nums text-[#F4DFB4]">
                {formatNumber(favorites.length)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {favorites.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {favorites.map(({ id, book }) => {
            const isAvailable = book.availableQty > 0;
            return (
              <div
                key={id}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#BC904F]/25 bg-surface shadow-[0_6px_20px_-10px_rgba(91,59,35,0.2)] transition duration-200 hover:-translate-y-1 hover:border-[#BC904F]/60 dark:border-walnut/80 dark:bg-espresso/90"
              >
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
                  <FavoriteButton
                    bookId={book.id}
                    initialSaved
                    className="absolute bottom-2.5 right-2.5 z-20"
                  />
                </div>

                <Link href={`/books/${book.id}`} className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#7C192E] dark:text-[#E2B86B]">
                    <span className="truncate">{book.category}</span>
                    <span className="shrink-0 tabular-nums text-ink-muted">{book.bookCode}</span>
                  </div>

                  <h2 className="mt-1.5 line-clamp-2 min-h-[2.6em] text-sm font-semibold leading-snug text-ink transition group-hover:text-[#7C192E] dark:group-hover:text-[#E2B86B]">
                    {book.title}
                  </h2>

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
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#7C192E] dark:text-[#E2B86B]">
                      เปิดดู
                      <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Bookmark className="h-6 w-6 text-[#BC904F]" aria-hidden="true" />}
          title="ยังไม่มีหนังสือที่บันทึกไว้"
          description="กดปุ่มบุ๊กมาร์กบนหนังสือที่สนใจในคลังหนังสือหรือหน้าแนะนำ เพื่อเก็บไว้อ่านหรือยืมภายหลัง"
          action={
            <Link
              href="/books"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-maroon transition hover:bg-primary-hover"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              ไปที่คลังหนังสือ
            </Link>
          }
        />
      )}
    </div>
  );
}
