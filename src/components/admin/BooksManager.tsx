"use client";

import clsx from "clsx";
import {
  BookPlus,
  BookX,
  CircleAlert,
  Library,
  Loader2,
  Printer,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { BookCover } from "@/components/BookCover";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { BookLabelsModal } from "@/components/admin/BookLabelsModal";
import { CATEGORIES } from "@/lib/constants";
import { formatNumber } from "@/lib/date";
import type { BookDTO } from "@/lib/serializers";

type BookForm = {
  bookCode: string;
  title: string;
  author: string;
  category: string;
  shelfLocation: string;
  totalQty: string;
  publisher: string;
  publishedYear: string;
  pages: string;
  coverUrl: string;
  description: string;
};

const EMPTY_FORM: BookForm = {
  bookCode: "",
  title: "",
  author: "",
  category: CATEGORIES[0],
  shelfLocation: "",
  totalQty: "1",
  publisher: "",
  publishedYear: "",
  pages: "",
  coverUrl: "",
  description: "",
};

function stockMeta(book: BookDTO): { label: string; className: string } {
  if (book.availableQty <= 0) {
    return { label: "หมด", className: "bg-status-red text-status-redText" };
  }
  if (book.availableQty <= 1) {
    return { label: "ใกล้หมด", className: "bg-status-amber text-status-amberText" };
  }
  return { label: "พร้อมให้ยืม", className: "bg-[#77897F]/15 text-[#4F6258] dark:bg-[#77897F]/25 dark:text-[#D9E4DD]" };
}

/** หน้าจัดการคลังหนังสือ — เพิ่ม / แก้ไข / ลบ / อัปเดตจำนวนเล่ม (ระบบคำนวณเล่มคงเหลืออัตโนมัติจากเล่มที่ถูกยืมอยู่) */
export function BooksManager({ books, initialQuery = "" }: { books: BookDTO[]; initialQuery?: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [query, setQuery] = useState(initialQuery);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BookDTO | null>(null);
  const [form, setForm] = useState<BookForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<BookDTO | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [labelsOpen, setLabelsOpen] = useState(false);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return books;
    return books.filter((book) =>
      [book.bookCode, book.title, book.author, book.category, book.shelfLocation].some((value) =>
        value.toLowerCase().includes(keyword)
      )
    );
  }, [books, query]);

  const totalTitles = books.length;
  const totalCopies = books.reduce((sum, book) => sum + book.totalQty, 0);
  const availableCopies = books.reduce((sum, book) => sum + book.availableQty, 0);
  const outOfStock = books.filter((book) => book.availableQty <= 0).length;

  const editingOnLoan = editing ? Math.max(0, editing.totalQty - editing.availableQty) : 0;

  function updateField<K extends keyof BookForm>(key: K, value: BookForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(book: BookDTO) {
    setEditing(book);
    setForm({
      bookCode: book.bookCode,
      title: book.title,
      author: book.author,
      category: book.category,
      shelfLocation: book.shelfLocation,
      totalQty: String(book.totalQty),
      publisher: book.publisher ?? "",
      publishedYear: book.publishedYear ? String(book.publishedYear) : "",
      pages: book.pages ? String(book.pages) : "",
      coverUrl: book.coverUrl ?? "",
      description: book.description,
    });
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (formBusy) return;
    setFormOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formBusy) return;
    setFormError(null);

    const bookCode = form.bookCode.trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,20}$/.test(bookCode)) {
      setFormError("รหัสหนังสือใช้ตัวอักษรอังกฤษ ตัวเลข หรือขีดกลาง 2–20 ตัว เช่น BK-013");
      return;
    }
    if (!form.title.trim()) {
      setFormError("กรุณากรอกชื่อหนังสือ");
      return;
    }
    if (!form.author.trim()) {
      setFormError("กรุณากรอกชื่อผู้แต่ง");
      return;
    }
    if (!CATEGORIES.includes(form.category as (typeof CATEGORIES)[number])) {
      setFormError("กรุณาเลือกหมวดหมู่หนังสือจากรายการ");
      return;
    }
    if (!form.shelfLocation.trim()) {
      setFormError("กรุณากรอกตำแหน่งชั้นวาง");
      return;
    }
    if (form.description.trim().length < 10) {
      setFormError("เรื่องย่อต้องมีอย่างน้อย 10 ตัวอักษร");
      return;
    }

    const totalQty = Number(form.totalQty);
    if (!Number.isInteger(totalQty) || totalQty < 1 || totalQty > 999) {
      setFormError("จำนวนเล่มทั้งหมดต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 999 เล่ม");
      return;
    }
    if (editing && totalQty < editingOnLoan) {
      setFormError(
        `ไม่สามารถลดจำนวนเล่มเหลือ ${totalQty} เล่มได้ เนื่องจากมีหนังสือถูกยืมอยู่ออกไปแล้ว ${editingOnLoan} เล่ม`
      );
      return;
    }

    if (form.publishedYear.trim() !== "") {
      const year = Number(form.publishedYear);
      const maxYear = new Date().getFullYear() + 544;
      if (!Number.isInteger(year) || year < 2500 || year > maxYear) {
        setFormError(`ปีที่พิมพ์ (พ.ศ.) ต้องเป็นจำนวนเต็มระหว่าง 2500 ถึง ${maxYear}`);
        return;
      }
    }
    if (form.pages.trim() !== "") {
      const pages = Number(form.pages);
      if (!Number.isInteger(pages) || pages < 1 || pages > 10000) {
        setFormError("จำนวนหน้าต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 10,000 หน้า");
        return;
      }
    }

    const coverUrl = form.coverUrl.trim();
    if (
      coverUrl !== "" &&
      !/^https?:\/\/[^\s]+$/i.test(coverUrl) &&
      !/^\/(covers|uploads\/covers)\/[A-Za-z0-9._-]+$/.test(coverUrl)
    ) {
      setFormError("ลิงก์รูปปกต้องขึ้นต้นด้วย http:// หรือ https:// หรือเป็นไฟล์ในระบบ เช่น /covers/bk-001.svg");
      return;
    }

    setFormBusy(true);
    try {
      const payload = {
        bookCode,
        title: form.title.trim(),
        author: form.author.trim(),
        category: form.category,
        description: form.description.trim(),
        shelfLocation: form.shelfLocation.trim(),
        publisher: form.publisher.trim(),
        publishedYear: form.publishedYear.trim(),
        pages: form.pages.trim(),
        coverUrl,
        totalQty,
      };
      const response = await fetch(editing ? `/api/admin/books/${editing.id}` : "/api/admin/books", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setFormError(data.error ?? "บันทึกข้อมูลหนังสือไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      toast(data.message ?? "บันทึกข้อมูลหนังสือเรียบร้อยแล้ว", "success");
      setFormOpen(false);
      router.refresh();
    } catch {
      setFormError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setFormBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/admin/books/${deleteTarget.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast(data.error ?? "ลบหนังสือไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
        setDeleteTarget(null);
        router.refresh();
        return;
      }
      toast(data.message ?? "ลบหนังสือเรียบร้อยแล้ว", "success");
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง", "error");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">จัดการคลังหนังสือ</h1>
          <p className="page-subtitle">เพิ่ม แก้ไข ลบ และปรับจำนวนเล่มหนังสือในคลังห้องสมุด</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {selectedIds.length > 0 ? (
            <button type="button" onClick={() => setLabelsOpen(true)} className="btn-outline w-full sm:w-auto">
              <Printer className="h-4 w-4" />พิมพ์สติกเกอร์บาร์โค้ด ({selectedIds.length})
            </button>
          ) : null}
          <button type="button" onClick={openCreate} className="btn-primary w-full shrink-0 sm:w-auto">
            <BookPlus className="h-4 w-4" />เพิ่มหนังสือ
          </button>
        </div>
      </header>

      {/* สรุปคลังหนังสือ */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">ชื่อเรื่องทั้งหมด</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">{formatNumber(totalTitles)} รายการ</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">จำนวนเล่มทั้งหมด</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">{formatNumber(totalCopies)} เล่ม</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">คงเหลือพร้อมให้ยืม</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-status-greenText">
            {formatNumber(availableCopies)} เล่ม
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">หนังสือหมดสต็อก</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-status-redText">{formatNumber(outOfStock)} รายการ</p>
        </div>
      </section>

      <section className="card p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหารหัสหนังสือ ชื่อเรื่อง ผู้แต่ง หมวดหมู่ หรือชั้นวาง..."
            aria-label="ค้นหาหนังสือในคลัง"
            className="field-input pl-11"
          />
        </div>
        {filtered.length > 0 ? (
          <label className="mt-3 inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-ink-muted">
            <input
              type="checkbox"
              checked={filtered.every((book) => selectedIds.includes(book.id))}
              onChange={(event) => {
                setSelectedIds((current) =>
                  event.target.checked
                    ? Array.from(new Set([...current, ...filtered.map((book) => book.id)]))
                    : current.filter((id) => !filtered.some((book) => book.id === id)),
                );
              }}
            />
            เลือกทั้งหมดในผลลัพธ์
          </label>
        ) : null}
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Library className="h-6 w-6" aria-hidden="true" />}
          title={books.length === 0 ? "ยังไม่มีหนังสือในคลัง" : "ไม่พบหนังสือตามคำค้นหา"}
          description={
            books.length === 0
              ? "เริ่มต้นเพิ่มหนังสือเล่มแรกเข้าสู่คลังห้องสมุดของวิทยาลัย"
              : "ลองค้นหาด้วยคำอื่น หรือล้างคำค้นหาเพื่อดูรายการทั้งหมด"
          }
          action={
            books.length === 0 ? (
              <button type="button" onClick={openCreate} className="btn-primary">
                <BookPlus className="h-4 w-4" aria-hidden="true" />
                เพิ่มหนังสือเล่มแรก
              </button>
            ) : (
              <button type="button" onClick={() => setQuery("")} className="btn-outline">
                ล้างคำค้นหา
              </button>
            )
          }
        />
      ) : (
        <>
          {/* ตารางสำหรับจอคอมพิวเตอร์ */}
          <section className="card hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="bg-canvas/80 text-xs font-semibold text-ink-muted">
                    <th scope="col" className="w-10 px-4 py-3"><span className="sr-only">เลือก</span></th>
                    <th scope="col" className="px-4 py-3 font-semibold">หนังสือ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">หมวดหมู่ / ชั้นวาง</th>
                    <th scope="col" className="px-4 py-3 font-semibold">จำนวนคงเหลือ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">สถานะ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70 text-sm">
                  {filtered.map((book) => {
                    const stock = stockMeta(book);
                    return (
                      <tr key={book.id} className="align-middle transition hover:bg-canvas/50">
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(book.id)}
                            onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, book.id] : current.filter((id) => id !== book.id))}
                            aria-label={`เลือก ${book.title}`}
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="relative block h-[60px] w-11 shrink-0 overflow-hidden rounded-md bg-primary-soft shadow-soft ring-1 ring-line">
                              <BookCover title={book.title} coverUrl={book.coverUrl} author={book.author} code={book.bookCode} category={book.category} compact />
                            </span>
                            <div className="min-w-0">
                              <p className="line-clamp-2 max-w-[300px] font-semibold leading-snug text-ink">{book.title}</p>
                              <p className="mt-0.5 text-xs text-ink-muted">{book.author}</p>
                              <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">รหัส {book.bookCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="max-w-[200px] px-4 py-3.5">
                          <p className="text-sm font-medium text-ink">{book.category}</p>
                          <p className="mt-0.5 text-xs text-ink-muted">{book.shelfLocation}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-display text-lg font-bold leading-none tabular-nums text-ink">
                            {formatNumber(book.availableQty)}
                            <span className="ml-1 text-xs font-medium text-ink-muted">/ {formatNumber(book.totalQty)} เล่ม</span>
                          </p>
                          <div className="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-line">
                            <div
                              className={clsx(
                                "h-full rounded-full",
                                book.availableQty <= 0 ? "bg-[#DC2626]" : book.availableQty <= 1 ? "bg-[#D97706]" : "bg-primary"
                              )}
                              style={{
                                width: `${book.totalQty > 0 ? Math.min(100, Math.round((book.availableQty / book.totalQty) * 100)) : 0}%`,
                              }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={clsx("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold leading-none", stock.className)}>
                            {stock.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEdit(book)}
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(book)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-status-red px-2.5 py-1.5 text-xs font-semibold text-status-redText transition hover:bg-red-200"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* การ์ดสำหรับจอแท็บเล็ต/มือถือ */}
          <section className="grid gap-3 sm:grid-cols-2 lg:hidden" aria-label="รายการหนังสือ">
            {filtered.map((book) => {
              const stock = stockMeta(book);
              return (
                <article key={book.id} className="card flex gap-3.5 p-4">
                  <span className="relative block h-[104px] w-[78px] shrink-0 overflow-hidden rounded-lg bg-primary-soft shadow-soft ring-1 ring-line">
                    <BookCover title={book.title} coverUrl={book.coverUrl} author={book.author} code={book.bookCode} category={book.category} compact />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-ink">{book.title}</p>
                      <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-tight", stock.className)}>
                        {stock.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">{book.author}</p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">
                      {book.bookCode} · {book.category}
                    </p>
                    <p className="mt-1.5 text-xs tabular-nums text-ink-muted">
                      คงเหลือ <span className="font-semibold text-ink">{book.availableQty}</span> / {book.totalQty} เล่ม ·{" "}
                      {book.shelfLocation}
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(book)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2.5 py-2 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft hover:text-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(book)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-status-red px-3 py-2 text-xs font-semibold text-status-redText transition hover:bg-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ลบ
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}

      {/* Modal เพิ่ม/แก้ไขหนังสือ */}
      <Modal
        open={formOpen}
        title={editing ? "แก้ไขข้อมูลหนังสือ" : "เพิ่มหนังสือใหม่"}
        description={
          editing
            ? `แก้ไขข้อมูลของ “${editing.title}” — จำนวนเล่มคงเหลือจะถูกคำนวณอัตโนมัติจากจำนวนที่ถูกยืมอยู่`
            : "กรอกข้อมูลหนังสือเล่มใหม่เพื่อเพิ่มเข้าสู่คลังห้องสมุด ระบบจะตั้งจำนวนคงเหลือเท่ากับจำนวนเล่มทั้งหมด"
        }
        onClose={closeForm}
        busy={formBusy}
        size="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-status-red px-3.5 py-3 text-sm font-medium leading-relaxed text-status-redText"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="book-code" className="field-label">
                รหัสหนังสือ <span className="text-primary">*</span>
              </label>
              <input
                id="book-code"
                type="text"
                maxLength={20}
                value={form.bookCode}
                onChange={(event) => updateField("bookCode", event.target.value.toUpperCase())}
                placeholder="เช่น BK-013"
                className="field-input tabular-nums"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="book-category" className="field-label">
                หมวดหมู่ <span className="text-primary">*</span>
              </label>
              <select
                id="book-category"
                value={form.category}
                onChange={(event) => updateField("category", event.target.value)}
                className="field-input"
                disabled={formBusy}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="book-title" className="field-label">
                ชื่อหนังสือ <span className="text-primary">*</span>
              </label>
              <input
                id="book-title"
                type="text"
                maxLength={200}
                value={form.title}
                onChange={(event) => updateField("title", event.target.value)}
                placeholder="กรอกชื่อเรื่องเต็ม"
                className="field-input"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="book-author" className="field-label">
                ผู้แต่ง <span className="text-primary">*</span>
              </label>
              <input
                id="book-author"
                type="text"
                maxLength={150}
                value={form.author}
                onChange={(event) => updateField("author", event.target.value)}
                placeholder="ชื่อผู้แต่งหรือคณะผู้จัดทำ"
                className="field-input"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="book-shelf" className="field-label">
                ตำแหน่งชั้นวาง <span className="text-primary">*</span>
              </label>
              <input
                id="book-shelf"
                type="text"
                maxLength={100}
                value={form.shelfLocation}
                onChange={(event) => updateField("shelfLocation", event.target.value)}
                placeholder="เช่น ความรู้ทั่วไป ชั้น 4 / D-04"
                className="field-input"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="book-total" className="field-label">
                จำนวนเล่มทั้งหมด (เล่ม) <span className="text-primary">*</span>
              </label>
              <input
                id="book-total"
                type="number"
                min={1}
                max={999}
                step={1}
                value={form.totalQty}
                onChange={(event) => updateField("totalQty", event.target.value)}
                className="field-input tabular-nums"
                disabled={formBusy}
              />
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                {editing
                  ? `ขณะนี้มีหนังสือถูกยืมอยู่ออกไป ${editingOnLoan} เล่ม จึงต้องตั้งจำนวนทั้งหมดไม่น้อยกว่า ${editingOnLoan} เล่ม`
                  : "จำนวนคงเหลือพร้อมให้ยืมจะเท่ากับจำนวนเล่มทั้งหมดเมื่อเพิ่มใหม่"}
              </p>
            </div>
            <div>
              <label htmlFor="book-publisher" className="field-label">
                สำนักพิมพ์ (ไม่บังคับ)
              </label>
              <input
                id="book-publisher"
                type="text"
                maxLength={150}
                value={form.publisher}
                onChange={(event) => updateField("publisher", event.target.value)}
                placeholder="เช่น สำนักพิมพ์ซีเอ็ด"
                className="field-input"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="book-year" className="field-label">
                ปีที่พิมพ์ พ.ศ. (ไม่บังคับ)
              </label>
              <input
                id="book-year"
                type="number"
                inputMode="numeric"
                min={2500}
                max={new Date().getFullYear() + 544}
                step={1}
                value={form.publishedYear}
                onChange={(event) => updateField("publishedYear", event.target.value)}
                placeholder="เช่น 2568"
                className="field-input tabular-nums"
                disabled={formBusy}
              />
            </div>
            <div>
              <label htmlFor="book-pages" className="field-label">
                จำนวนหน้า (ไม่บังคับ)
              </label>
              <input
                id="book-pages"
                type="number"
                inputMode="numeric"
                min={1}
                max={10000}
                step={1}
                value={form.pages}
                onChange={(event) => updateField("pages", event.target.value)}
                placeholder="เช่น 240"
                className="field-input tabular-nums"
                disabled={formBusy}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="book-cover" className="field-label">
                ลิงก์รูปปก (ไม่บังคับ)
              </label>
              <input
                id="book-cover"
                type="text"
                maxLength={500}
                value={form.coverUrl}
                onChange={(event) => updateField("coverUrl", event.target.value)}
                placeholder="เช่น /covers/bk-001.svg หรือ https://... (เว้นว่างเพื่อใช้ปกรูปแบบอัตโนมัติ)"
                className="field-input"
                disabled={formBusy}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="book-description" className="field-label">
                เรื่องย่อ <span className="text-primary">*</span>{" "}
                <span className="font-normal text-ink-muted">(อย่างน้อย 10 ตัวอักษร)</span>
              </label>
              <textarea
                id="book-description"
                rows={4}
                maxLength={3000}
                value={form.description}
                onChange={(event) => updateField("description", event.target.value)}
                placeholder="สรุปเนื้อหาโดยย่อของหนังสือ เพื่อให้นักศึกษาตัดสินใจยืมได้ง่ายขึ้น"
                className="field-input resize-y leading-relaxed"
                disabled={formBusy}
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={closeForm} disabled={formBusy} className="btn-outline">
              ยกเลิก
            </button>
            <button type="submit" disabled={formBusy} className="btn-primary">
              {formBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <BookPlus className="h-4 w-4" aria-hidden="true" />
              )}
              {formBusy ? "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "เพิ่มหนังสือ"}
            </button>
          </div>
        </form>
      </Modal>

      <BookLabelsModal
        open={labelsOpen}
        books={books.filter((book) => selectedIds.includes(book.id))}
        onClose={() => setLabelsOpen(false)}
      />

      {/* Confirmation Dialog การลบหนังสือ */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="ยืนยันการลบหนังสือ?"
        variant="danger"
        confirmLabel="ลบหนังสือ"
        loading={deleteBusy}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!deleteBusy) setDeleteTarget(null);
        }}
        description={
          deleteTarget ? (
            <>
              <p>
                ต้องการลบหนังสือ <span className="font-semibold text-ink">“{deleteTarget.title}”</span> (
                <span className="tabular-nums">{deleteTarget.bookCode}</span>) ออกจากคลังใช่หรือไม่
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-status-red px-3 py-2.5 text-xs leading-relaxed text-status-redText">
                <BookX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                การลบไม่สามารถย้อนกลับได้ และระบบจะไม่อนุญาตให้ลบหนังสือที่มีประวัติการยืม–คืนในระบบ
              </p>
            </>
          ) : null
        }
      />
    </div>
  );
}
