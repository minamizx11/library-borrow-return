"use client";

import { ArrowUpDown, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BOOK_SORT_OPTIONS, type BookSort } from "@/lib/book-sort";

type BooksSortSelectProps = {
  q: string;
  category: string;
  sort: BookSort;
};

/**
 * Dropdown เรียงลำดับหนังสือในหน้า /books
 * เปลี่ยนค่าแล้ว push URL ใหม่ (sort/category/q) พร้อมรีเซ็ตจำนวนที่แสดงกลับเป็น 24 เล่มแรก
 */
export function BooksSortSelect({ q, category, sort }: BooksSortSelectProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleChange(value: string) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (value !== "default") params.set("sort", value);
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/books?${qs}` : "/books", { scroll: false });
    });
  }

  return (
    <div className="relative w-full sm:w-auto">
      <ArrowUpDown
        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
        aria-hidden="true"
      />
      <select
        aria-label="เรียงลำดับหนังสือ"
        value={sort}
        onChange={(event) => handleChange(event.target.value)}
        disabled={pending}
        className="field-input h-10 min-h-0 w-full appearance-none py-1.5 pl-9 pr-8 text-xs font-semibold sm:w-auto"
      >
        {BOOK_SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
        aria-hidden="true"
      />
    </div>
  );
}
