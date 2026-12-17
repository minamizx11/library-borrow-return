import clsx from "clsx";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BookCover } from "@/components/ui/BookCover";

export type BookCardData = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  coverUrl: string | null;
  availableQty: number;
  totalQty: number;
};

type BookCardProps = {
  book: BookCardData;
  isMine?: boolean;
  priority?: boolean;
};

/**
 * การ์ดหนังสือในคลัง (ปกรูป 3:4, ป้ายสถานะมุมขวาบน, ชื่อเรื่องไม่เกิน 2 บรรทัด, จำนวนคงเหลือ)
 * ใช้ได้ทั้งหน้าคลังหนังสือและส่วน "หนังสือในหมวดเดียวกัน"
 */
export function BookCard({ book, isMine = false, priority = false }: BookCardProps) {
  const available = book.availableQty > 0;
  const lowStock = available && book.availableQty <= 2;

  return (
    <Link
      href={`/books/${book.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-surface shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/20 hover:shadow-lift"
      aria-label={`ดูรายละเอียดหนังสือ ${book.title}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-canvas">
        <BookCover
          src={book.coverUrl}
          title={book.title}
          author={book.author}
          code={book.bookCode}
          category={book.category}
          priority={priority}
          className="h-full w-full"
          imageClassName="transition-transform duration-500 group-hover:scale-[1.04]"
        />

        {/* ป้ายสถานะมุมขวาบน: ว่าง / ถูกยืมหมด */}
        <span
          className={clsx(
            "badge absolute right-2.5 top-2.5 px-2.5 py-1 text-[11px] shadow-soft backdrop-blur-sm",
            available ? "bg-status-green/95 text-status-greenText" : "bg-status-red/95 text-status-redText",
          )}
        >
          <span className={clsx("h-1.5 w-1.5 rounded-full", available ? "bg-green-600" : "bg-red-600")} aria-hidden="true" />
          {available ? "ว่าง" : "ถูกยืมหมด"}
        </span>

        {isMine ? (
          <span className="badge absolute left-2.5 top-2.5 bg-primary/95 px-2.5 py-1 text-[11px] text-white shadow-soft">
            อยู่ในรายการของคุณ
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-primary">
          <span className="truncate">{book.category}</span>
          <span className="text-line" aria-hidden="true">
            •
          </span>
          <span className="shrink-0 tabular-nums text-ink-muted">{book.bookCode}</span>
        </p>
        <h3 className="mt-1.5 line-clamp-2 font-display text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-primary sm:text-base">
          {book.title}
        </h3>
        <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{book.author}</p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-3 text-xs">
          <span className={clsx("leading-snug", available ? "text-ink-muted" : "font-medium text-red-700")}>
            {available ? (
              <>
                คงเหลือ{" "}
                <span className={clsx("font-semibold tabular-nums", lowStock ? "text-accent-dark" : "text-ink")}>
                  {book.availableQty}
                </span>{" "}
                / {book.totalQty} เล่ม
              </>
            ) : (
              <>คงเหลือ 0 / {book.totalQty} เล่ม</>
            )}
          </span>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-white">
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
