"use client";

import {
  ArrowRight,
  Bell,
  BookOpen,
  CircleAlert,
  Hourglass,
  Moon,
  ScanBarcode,
  Search,
  Sun,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarcodeQuickModal } from "@/components/admin/BarcodeQuickModal";
import { MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { formatNumber, formatThaiDateTime, getCurrentBuddhistYear } from "@/lib/date";
import { getInitials } from "@/lib/mask";

export type PendingAlertItem = {
  id: number;
  studentName: string;
  studentId: string | null;
  bookTitle: string;
  createdAt: string;
};

type SearchStudent = {
  id: number;
  studentId: string | null;
  fullName: string;
  department: string | null;
  level: string | null;
  isActive: boolean;
  activeCount: number;
};

type SearchBook = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  totalQty: number;
  availableQty: number;
};

type AdminTopbarProps = {
  pendingCount: number;
  overdueCount: number;
  pendingItems: PendingAlertItem[];
};

/**
 * แถบหัวด้านบนของฝั่งผู้ดูแลระบบ — ค้นหาด่วน, สแกนบาร์โค้ดยืม–คืนด่วน,
 * สลับ Light / Dark Mode และกระดิ่งแจ้งเตือนคำขอรออนุมัติ (Badge ตัวเลข)
 */
export function AdminTopbar({ pendingCount, overdueCount, pendingItems }: AdminTopbarProps) {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [students, setStudents] = useState<SearchStudent[]>([]);
  const [books, setBooks] = useState<SearchBook[]>([]);

  const [bellOpen, setBellOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const searchWrapRef = useRef<HTMLDivElement>(null);
  const bellWrapRef = useRef<HTMLDivElement>(null);

  // อ่านธีมปัจจุบันหลัง mount
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  useEffect(() => {
    const openQuickScan = () => setScanOpen(true);
    window.addEventListener("open-barcode-quick", openQuickScan);
    return () => window.removeEventListener("open-barcode-quick", openQuickScan);
  }, []);

  // ปิด dropdown เมื่อคลิกนอกพื้นที่หรือกด Escape
  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) setSearchOpen(false);
      if (bellWrapRef.current && !bellWrapRef.current.contains(target)) setBellOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // ค้นหาด่วนแบบ Debounce
  useEffect(() => {
    const keyword = query.trim();
    if (!keyword) {
      setStudents([]);
      setBooks([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/search?q=${encodeURIComponent(keyword)}`, { cache: "no-store" });
        const data = (await response.json()) as { students?: SearchStudent[]; books?: SearchBook[] };
        if (cancelled) return;
        if (!response.ok) {
          setStudents([]);
          setBooks([]);
        } else {
          setStudents(data.students ?? []);
          setBooks(data.books ?? []);
        }
      } catch {
        if (!cancelled) {
          setStudents([]);
          setBooks([]);
        }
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
      // เบราว์เซอร์อาจปิดการเก็บข้อมูล — ยังสลับธีมได้ตามปกติในหน้านี้
    }
  }

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
    setStudents([]);
    setBooks([]);
  }

  const keyword = query.trim();
  const noResults = keyword !== "" && !searching && students.length === 0 && books.length === 0;

  return (
    <>
      <header className="no-print sticky top-16 z-20 border-b border-line/70 bg-surface/85 backdrop-blur-xl lg:top-0">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 lg:px-8">
          <div className="hidden min-w-[190px] flex-col leading-tight xl:flex">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">หน้าหลัก / แดชบอร์ดภาพรวม</span>
            <span className="mt-0.5 text-xs font-semibold text-primary">ระบบผู้ดูแลห้องสมุด</span>
          </div>
          {/* ช่องค้นหาด่วน */}
          <div ref={searchWrapRef} className="relative min-w-0 flex-1">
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
              placeholder="ค้นหารหัสนักศึกษา ชื่อนักศึกษา ชื่อหนังสือ หรือรหัสหนังสือ..."
              aria-label="ค้นหาด่วนจากรหัสนักศึกษา ชื่อนักศึกษา ชื่อหนังสือ หรือรหัสหนังสือ"
              className="field-input py-2 pl-9 pr-3 text-sm"
            />

            {searchOpen && keyword !== "" ? (
              <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-lift">
                {searching && students.length === 0 && books.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-ink-muted">กำลังค้นหา...</p>
                ) : null}

                {noResults ? (
                  <p className="px-2 py-3 text-xs leading-relaxed text-ink-muted">
                    ไม่พบนักศึกษาหรือหนังสือที่ตรงกับ “<span className="font-semibold text-ink">{keyword}</span>” — ลองค้นหาด้วยรหัสนักศึกษา รหัสหนังสือ หรือชื่อบางส่วน
                  </p>
                ) : null}

                {students.length > 0 ? (
                  <div className="mb-1">
                    <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                      นักศึกษา ({students.length})
                    </p>
                    <ul>
                      {students.map((student) => (
                        <li key={student.id}>
                          <Link
                            href={`/admin/students?q=${encodeURIComponent(student.studentId ?? student.fullName)}`}
                            onClick={closeSearch}
                            className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-primary-soft/70"
                          >
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary ring-1 ring-primary/10"
                            >
                              {getInitials(student.fullName)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-ink">{student.fullName}</span>
                              <span className="block truncate text-[11px] tabular-nums text-ink-muted">
                                รหัส {student.studentId ?? "-"}
                                {student.department ? ` · ${student.department}` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span
                                className={`block text-[10px] font-semibold ${
                                  student.isActive ? "text-status-greenText" : "text-status-redText"
                                }`}
                              >
                                {student.isActive ? "ใช้งานปกติ" : "ถูกระงับ"}
                              </span>
                              <span className="block text-[10px] tabular-nums text-ink-faint">
                                ยืม/ขอค้าง {student.activeCount}/{MAX_ACTIVE_BORROWS}
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {books.length > 0 ? (
                  <div>
                    <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                      หนังสือ ({books.length})
                    </p>
                    <ul>
                      {books.map((book) => (
                        <li key={book.id}>
                          <Link
                            href={`/admin/books?q=${encodeURIComponent(book.bookCode)}`}
                            onClick={closeSearch}
                            className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-primary-soft/70"
                          >
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-dark"
                            >
                              <BookOpen className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-ink">{book.title}</span>
                              <span className="block truncate text-[11px] text-ink-muted">
                                <span className="font-mono tabular-nums">{book.bookCode}</span> · {book.author} · {book.category}
                              </span>
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                book.availableQty > 0
                                  ? "bg-status-green text-status-greenText"
                                  : "bg-status-red text-status-redText"
                              }`}
                            >
                              คงเหลือ {book.availableQty}/{book.totalQty}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* ปุ่มสแกนบาร์โค้ด */}
          <span className="hidden shrink-0 rounded-full border border-accent/40 bg-accent-soft px-3 py-1.5 text-[11px] font-semibold tabular-nums text-accent-dark 2xl:inline-flex">
            ปีการศึกษา {getCurrentBuddhistYear()}
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setBellOpen(false);
              setScanOpen(true);
            }}
            className="btn-primary shrink-0 px-3 py-2 text-xs sm:px-4 sm:text-sm"
            aria-label="สแกนบาร์โค้ดเพื่อยืม–คืนด่วน"
          >
            <ScanBarcode className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">สแกนบาร์โค้ด</span>
          </button>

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

          {/* กระดิ่งแจ้งเตือนคำขอรออนุมัติ */}
          <div ref={bellWrapRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setBellOpen((prev) => !prev)}
              className="btn-icon relative border border-line bg-surface"
              aria-label={`การแจ้งเตือน — มีคำขอรออนุมัติ ${pendingCount} รายการ`}
              aria-expanded={bellOpen}
              aria-haspopup="true"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              {pendingCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface">
                  {pendingCount > 99 ? "99+" : formatNumber(pendingCount)}
                </span>
              ) : null}
            </button>

            {bellOpen ? (
              <div className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-lift">
                <div className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
                  <div>
                    <p className="font-display text-sm font-bold text-ink">การแจ้งเตือน</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      คำขอรออนุมัติ <span className="font-semibold tabular-nums text-ink">{formatNumber(pendingCount)}</span> รายการ
                    </p>
                  </div>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      pendingCount > 0 ? "bg-status-amber text-status-amberText" : "bg-status-green text-status-greenText"
                    }`}
                  >
                    <Hourglass className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                {overdueCount > 0 ? (
                  <Link
                    href="/admin/borrows?tab=overdue"
                    onClick={() => setBellOpen(false)}
                    className="flex items-center gap-2 border-b border-line/70 bg-status-red px-4 py-2.5 text-xs font-medium text-status-redText transition hover:brightness-95"
                  >
                    <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    มีรายการเกินกำหนดคืน <span className="font-bold tabular-nums">{formatNumber(overdueCount)}</span> รายการ
                    <ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                ) : null}

                {pendingItems.length === 0 ? (
                  <p className="px-4 py-5 text-center text-xs leading-relaxed text-ink-muted">
                    ไม่มีคำขอรออนุมัติในขณะนี้
                  </p>
                ) : (
                  <ul className="max-h-72 divide-y divide-line/70 overflow-y-auto">
                    {pendingItems.map((item) => (
                      <li key={item.id} className="px-4 py-2.5">
                        <div className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
                          >
                            <UserRound className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-ink">{item.studentName}</p>
                            <p className="line-clamp-1 text-[11px] text-ink-muted">
                              ขอยืม “{item.bookTitle}”
                            </p>
                            <p className="mt-0.5 text-[10px] tabular-nums text-ink-faint">
                              {item.studentId ?? "-"} · {formatThaiDateTime(item.createdAt)}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="border-t border-line/70 p-2.5">
                  <Link
                    href="/admin/borrows?tab=pending"
                    onClick={() => setBellOpen(false)}
                    className="btn-primary w-full px-3 py-2 text-xs"
                  >
                    ไปจัดการคำขอทั้งหมด
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <BarcodeQuickModal
        open={scanOpen}
        onClose={() => {
          setScanOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
