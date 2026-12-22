"use client";

import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  ExternalLink,
  Eye,
  FileText,
  Hash,
  Layers,
  MapPin,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookCover } from "@/components/BookCover";
import { BorrowButton } from "@/components/BorrowButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { formatNumber } from "@/lib/date";

export type BooksGridBook = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  shelfLocation: string;
  coverUrl: string | null;
  publisher: string | null;
  publishedYear: number | null;
  pages: number | null;
  description: string;
  availableQty: number;
  totalQty: number;
  existingStatus: "pending" | "borrowed" | "overdue" | null;
  isSaved: boolean;
};

type BooksGridProps = {
  books: BooksGridBook[];
  inUseCount: number;
  isStudent: boolean;
};

/**
 * กริดหนังสือในหน้า /books พร้อมปุ่ม "ดูด่วน" เปิด Quick View Modal
 * (คลิกที่การ์ด/ปกยังคงไปหน้า /books/[id] ได้ตามปกติ)
 */
export function BooksGrid({ books, inUseCount, isStudent }: BooksGridProps) {
  const [selected, setSelected] = useState<BooksGridBook | null>(null);
  const [portalReady, setPortalReady] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  // ปิด Modal ด้วย Escape + ล็อกการเลื่อนพื้นหลังขณะเปิด
  useEffect(() => {
    if (!selected) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selected]);

  const selectedAvailable = selected ? selected.availableQty > 0 : false;

  let disabledReason = "";
  if (selected) {
    if (!isStudent) {
      disabledReason = "เฉพาะนักศึกษาเท่านั้นที่ส่งคำขอยืมผ่านหน้านี้ได้";
    } else if (selected.availableQty <= 0) {
      disabledReason = "หนังสือเล่มนี้หมดสต็อกในขณะนี้ กรุณาเลือกหนังสือเล่มอื่นหรือกลับมาตรวจสอบภายหลัง";
    } else if (selected.existingStatus === "pending") {
      disabledReason = "คุณได้ส่งคำขอยืมหนังสือเล่มนี้แล้ว อยู่ระหว่างรอผู้ดูแลระบบตรวจสอบและอนุมัติ";
    } else if (selected.existingStatus === "borrowed" || selected.existingStatus === "overdue") {
      disabledReason = "คุณกำลังยืมหนังสือเล่มนี้อยู่ กรุณาดูวันครบกำหนดได้ที่หน้าการยืมของฉัน";
    } else if (inUseCount >= MAX_ACTIVE_BORROWS) {
      disabledReason = `คุณใช้โควตายืมครบ ${MAX_ACTIVE_BORROWS} เล่มแล้ว (รวมรายการที่รออนุมัติ) กรุณาคืนหนังสือก่อนจึงจะยืมเล่มใหม่ได้`;
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
        {books.map((book) => {
          const isAvailable = book.availableQty > 0;
          return (
            <div
              key={book.id}
              data-book-id={book.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-parchment/80 bg-surface shadow-[0_6px_20px_-8px_rgba(91,59,35,0.16)] transition duration-200 hover:-translate-y-1 hover:border-antique/70 hover:shadow-[0_14px_30px_-10px_rgba(91,59,35,0.28)] focus-visible:ring-2 focus-visible:ring-antique/50 dark:border-walnut/80 dark:shadow-[0_10px_24px_-10px_rgba(0,0,0,0.65)] dark:hover:border-antique/60"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-primary-soft">
                <Link href={`/books/${book.id}`} className="block h-full w-full">
                  <BookCover
                    title={book.title}
                    coverUrl={book.coverUrl}
                    author={book.author}
                    code={book.bookCode}
                    category={book.category}
                    status={isAvailable ? "ว่าง" : "หมด"}
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setSelected(book)}
                  aria-label={`ดูด่วน ${book.title}`}
                  aria-haspopup="dialog"
                  className="absolute bottom-2.5 left-2.5 z-20 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/50 bg-white/90 px-2.5 text-xs font-semibold text-[#5B3B23] shadow-sm backdrop-blur-sm transition hover:border-[#BC904F]/70 hover:bg-white hover:text-[#7C192E] active:scale-95 dark:border-walnut/70 dark:bg-espresso/85 dark:text-[#E2B86B] dark:hover:border-antique/70 dark:hover:text-[#F4DFB4]"
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  ดูด่วน
                </button>
                <FavoriteButton
                  bookId={book.id}
                  initialSaved={book.isSaved}
                  className="absolute bottom-2.5 right-2.5 z-20"
                />
              </div>
              <Link href={`/books/${book.id}`} className="flex flex-1 flex-col p-3 sm:p-4">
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
              </Link>
            </div>
          );
        })}
      </div>

      {/* Quick View Modal (portal ไปที่ body เพื่อไม่ให้ติด margin/stacking ของเนื้อหา) */}
      {selected && portalReady
        ? createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-view-title"
            data-testid="quick-view-modal"
            className="relative my-auto max-h-[90vh] w-full max-w-3xl animate-scale-in overflow-y-auto rounded-2xl border border-line bg-surface shadow-lift"
          >
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setSelected(null)}
              aria-label="ปิดหน้าต่างดูด่วน"
              className="btn-icon absolute right-3 top-3 z-10 border border-line bg-surface/90 shadow-soft backdrop-blur-sm"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>

            <div className="grid gap-0 sm:grid-cols-[220px_minmax(0,1fr)]">
              {/* แผงปกหนังสือ */}
              <div className="relative flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#4E0A1B] via-[#7C192E] to-[#2B1810] p-5 sm:p-6">
                <div className="group relative aspect-[3/4] w-36 sm:w-full sm:max-w-[176px]">
                  <BookCover
                    title={selected.title}
                    coverUrl={selected.coverUrl}
                    author={selected.author}
                    code={selected.bookCode}
                    category={selected.category}
                    status={selectedAvailable ? "ว่าง" : "หมด"}
                  />
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tabular-nums shadow-sm ${
                    selectedAvailable ? "bg-[#77897F] text-white" : "bg-[#991B1B] text-white"
                  }`}
                >
                  {selectedAvailable
                    ? `ว่าง ${formatNumber(selected.availableQty)}/${formatNumber(selected.totalQty)} เล่ม`
                    : "หมดชั่วคราว"}
                </span>
              </div>

              {/* รายละเอียดหนังสือ */}
              <div className="min-w-0 p-5 sm:p-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  {selected.category}
                </span>

                <h2
                  id="quick-view-title"
                  className="mt-2.5 break-words pr-9 font-display text-xl font-bold leading-snug text-ink sm:text-2xl"
                >
                  {selected.title}
                </h2>

                <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-muted">
                  <UserRound className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="min-w-0 break-words">{selected.author}</span>
                </p>
                <p className="mt-1 text-xs text-ink-faint">
                  รหัสหนังสือ{" "}
                  <span className="font-mono font-semibold tabular-nums text-ink-muted">{selected.bookCode}</span>
                </p>

                <div className="mt-3 border-t border-line/70 pt-3">
                  <p className="text-xs font-semibold text-ink-faint">เรื่องย่อ</p>
                  <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                    {selected.description}
                  </p>
                </div>

                <dl className="mt-3 grid grid-cols-1 gap-2 text-xs min-[420px]:grid-cols-2">
                  <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-dark" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-ink-faint">ตำแหน่งชั้นวาง</dt>
                      <dd className="mt-0.5 break-words font-medium leading-relaxed text-ink">{selected.shelfLocation}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
                    <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-dark" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-ink-faint">สำนักพิมพ์</dt>
                      <dd className="mt-0.5 break-words font-medium leading-relaxed text-ink">
                        {selected.publisher ?? "-"}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
                    <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-dark" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-ink-faint">ปีที่พิมพ์</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-ink">
                        {selected.publishedYear ? `พ.ศ. ${selected.publishedYear}` : "-"}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-dark" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-ink-faint">จำนวนหน้า</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-ink">
                        {selected.pages ? `${formatNumber(selected.pages)} หน้า` : "-"}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
                    <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-dark" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-ink-faint">สถานะคงเหลือ</dt>
                      <dd
                        className={`mt-0.5 font-semibold tabular-nums ${
                          selectedAvailable ? "text-status-greenText" : "text-status-redText"
                        }`}
                      >
                        {selectedAvailable
                          ? `ว่าง ${formatNumber(selected.availableQty)}/${formatNumber(selected.totalQty)} เล่ม`
                          : "หมดชั่วคราว"}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
                    <Hash className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-dark" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-ink-faint">รหัสหนังสือ</dt>
                      <dd className="mt-0.5 font-mono font-semibold tabular-nums text-ink">{selected.bookCode}</dd>
                    </div>
                  </div>
                </dl>

                <div className="mt-4 space-y-2.5 border-t border-line/70 pt-4">
                  <BorrowButton
                    bookId={selected.id}
                    disabled={disabledReason.length > 0}
                    disabledReason={disabledReason}
                    alreadyRequested={Boolean(selected.existingStatus)}
                    label="ขอยืมหนังสือเล่มนี้"
                  />

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <FavoriteButton
                      bookId={selected.id}
                      initialSaved={selected.isSaved}
                      variant="pill"
                      className="w-full sm:flex-1"
                    />
                    <Link
                      href={`/books/${selected.id}`}
                      onClick={() => setSelected(null)}
                      className="btn-outline w-full sm:w-auto"
                    >
                      เปิดหน้าเต็ม
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>,
            document.body,
          )
        : null}
    </>
  );
}
