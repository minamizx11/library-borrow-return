"use client";

import { BookOpen, Moon, QrCode, Search, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { getCurrentBuddhistYear } from "@/lib/date";
import { StudentNotificationBell } from "./StudentNotificationBell";

type StudentTopbarProps = {
  isAdmin?: boolean;
};

type SearchBook = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  coverUrl: string | null;
  availableQty: number;
  totalQty: number;
};

const PAGE_LABELS: Array<{ prefix: string; label: string }> = [
  { prefix: "/books/", label: "รายละเอียดหนังสือ" },
  { prefix: "/books", label: "คลังหนังสือ" },
  { prefix: "/discover", label: "แนะนำ & ยอดนิยม" },
  { prefix: "/favorites", label: "รายการที่บันทึก" },
  { prefix: "/stats", label: "สถิติการอ่าน" },
  { prefix: "/my-borrows", label: "การยืมของฉัน" },
  { prefix: "/notifications", label: "การแจ้งเตือน" },
  { prefix: "/guide", label: "กติกา & ชั้นหนังสือ" },
  { prefix: "/profile", label: "ข้อมูลส่วนตัว" },
];

/** ปกจิ๋วใน Dropdown — ถ้ารูปโหลดไม่ติดหรือไม่มี จะแสดงปกสีเลือดหมูแทน */
function SearchThumb({ book }: { book: SearchBook }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(book.coverUrl) && !failed;

  return (
    <span
      aria-hidden="true"
      className="relative block h-12 w-9 shrink-0 overflow-hidden rounded-md border border-primary/15 bg-primary shadow-soft"
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={book.coverUrl ?? ""}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary to-primary-deep text-white">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

/**
 * แถบหัวด้านบนของฝั่งนักศึกษา — ออกแบบให้เหมือน AdminTopbar
 * (Breadcrumb, ช่องค้นหาหนังสือพร้อม Dropdown เรียลไทม์, ปีการศึกษา,
 * ปุ่มบัตรสมาชิก QR, Light/Dark, กระดิ่งแจ้งเตือน)
 */
export function StudentTopbar({ isAdmin = false }: StudentTopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [dark, setDark] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [books, setBooks] = useState<SearchBook[]>([]);
  const searchWrapRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  // ปิด Dropdown เมื่อคลิกนอกกล่องค้นหาหรือกด Escape
  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSearchOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // ค้นหาหนังสือแบบ Debounce 250ms
  useEffect(() => {
    const keyword = query.trim();
    if (!keyword) {
      setBooks([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/student/search?q=${encodeURIComponent(keyword)}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as { books?: SearchBook[] };
        if (cancelled) return;
        if (!response.ok) {
          setBooks([]);
        } else {
          setBooks(data.books ?? []);
        }
      } catch {
        if (!cancelled) setBooks([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("kantang-theme", next ? "dark" : "light");
    } catch {
      // เบราว์เซอร์อาจปิดการเก็บข้อมูล — ยังสลับธีมได้ตามปกติ
    }
  }

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
    setBooks([]);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keyword = query.trim();
    setSearchOpen(false);
    if (keyword) {
      router.push(`/books?q=${encodeURIComponent(keyword)}`);
    } else {
      router.push("/books");
    }
  }

  const keyword = query.trim();
  const noResults = keyword !== "" && !searching && books.length === 0;

  const currentLabel =
    PAGE_LABELS.find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`))?.label ??
    "คลังหนังสือ";

  return (
    <header className="no-print sticky top-16 z-20 border-b border-line/70 bg-surface/85 backdrop-blur-xl lg:top-0">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 lg:px-8">
        <div className="hidden min-w-[190px] flex-col leading-tight xl:flex">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
            หน้าหลัก / {currentLabel}
          </span>
          <span className="mt-0.5 text-xs font-semibold text-primary">
            ระบบห้องสมุดออนไลน์
          </span>
        </div>

        {/* ช่องค้นหาหนังสือพร้อม Dropdown เรียลไทม์ */}
        <form
          ref={searchWrapRef}
          onSubmit={handleSearch}
          className="relative min-w-0 flex-1"
          role="search"
        >
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => {
              if (query.trim()) setSearchOpen(true);
            }}
            placeholder="ค้นหาชื่อหนังสือ ผู้แต่ง หรือรหัสหนังสือ..."
            aria-label="ค้นหาชื่อหนังสือ ผู้แต่ง รหัสหนังสือ หรือหมวดหมู่"
            aria-expanded={searchOpen && keyword !== ""}
            aria-controls="student-search-results"
            autoComplete="off"
            className="field-input py-2 pl-9 pr-3 text-sm"
          />

          {searchOpen && keyword !== "" ? (
            <div
              id="student-search-results"
              aria-label="ผลการค้นหาหนังสือ"
              className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-lift"
            >
              {searching && books.length === 0 ? (
                <p className="px-2 py-3 text-xs text-ink-muted">กำลังค้นหา...</p>
              ) : null}

              {noResults ? (
                <p className="px-2 py-3 text-xs leading-relaxed text-ink-muted">
                  ไม่พบหนังสือที่ตรงกับ “<span className="font-semibold text-ink">{keyword}</span>” — ลองค้นหาด้วยชื่อหนังสือ ผู้แต่ง รหัสหนังสือ หรือหมวดหมู่
                </p>
              ) : null}

              {books.length > 0 ? (
                <ul className="space-y-0.5">
                  {books.map((book) => (
                    <li key={book.id}>
                      <Link
                        href={`/books/${book.id}`}
                        onClick={closeSearch}
                        className="flex items-start gap-3 rounded-lg px-2 py-2 transition hover:bg-primary-soft/70 focus-visible:bg-primary-soft/70"
                      >
                        <SearchThumb book={book} />

                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-semibold leading-relaxed text-ink">
                            {book.title}
                          </span>
                          <span className="mt-0.5 block break-words text-xs leading-relaxed text-ink-muted">
                            {book.author}
                          </span>
                          <span className="mt-1 block text-[11px] leading-relaxed text-ink-faint">
                            <span className="font-mono tabular-nums">{book.bookCode}</span>
                            <span aria-hidden="true"> · </span>
                            {book.category}
                          </span>
                        </span>

                        <span
                          className={`mt-0.5 shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold leading-relaxed tabular-nums ${
                            book.availableQty > 0
                              ? "bg-[#77897F] text-white"
                              : "bg-status-red text-status-redText"
                          }`}
                        >
                          {book.availableQty > 0 ? `ว่าง ${book.availableQty} เล่ม` : "หมด"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </form>

        <span className="hidden shrink-0 rounded-full border border-accent/40 bg-accent-soft px-3 py-1.5 text-[11px] font-semibold tabular-nums text-accent-dark 2xl:inline-flex">
          ปีการศึกษา {getCurrentBuddhistYear()}
        </span>

        {/* ปุ่มทางลัดบัตรสมาชิก QR Code */}
        <Link
          href="/profile"
          className="btn-primary shrink-0 px-3 py-2 text-xs sm:px-4 sm:text-sm"
          aria-label="เปิดบัตรสมาชิกห้องสมุด QR Code"
        >
          <QrCode className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">บัตรสมาชิก QR</span>
        </Link>

        {/* ปุ่มสลับ Light / Dark Mode */}
        <button
          type="button"
          onClick={toggleTheme}
          className="btn-icon border border-line bg-surface"
          aria-label={dark ? "สลับเป็นโหมดสว่าง (Light Mode)" : "สลับเป็นโหมดมืด (Dark Mode)"}
          title={dark ? "โหมดสว่าง" : "โหมดมืด"}
        >
          {dark ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>

        {/* กระดิ่งแจ้งเตือนนักศึกษา */}
        {!isAdmin ? <StudentNotificationBell /> : null}
      </div>
    </header>
  );
}
