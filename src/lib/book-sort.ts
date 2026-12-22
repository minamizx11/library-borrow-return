export const BOOK_SORT_OPTIONS = [
  { value: "default", label: "ค่าเริ่มต้น / รหัสหนังสือ" },
  { value: "newest", label: "มาใหม่ล่าสุด" },
  { value: "title", label: "ชื่อหนังสือ ก–ฮ" },
  { value: "available", label: "ว่างมากที่สุด" },
] as const;

export type BookSort = (typeof BOOK_SORT_OPTIONS)[number]["value"];

export const DEFAULT_BOOK_SORT: BookSort = "default";

export function parseBookSort(raw: string | null | undefined): BookSort {
  const found = BOOK_SORT_OPTIONS.find((option) => option.value === raw);
  return found ? found.value : DEFAULT_BOOK_SORT;
}
