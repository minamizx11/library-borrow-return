/**
 * ค่าคงที่กลางของระบบยืม–คืนหนังสือ วิทยาลัยการอาชีพกันตัง
 * อ้างอิง context.md และ ui-ux.md
 */

export const COLLEGE_NAME = "วิทยาลัยการอาชีพกันตัง";
export const COLLEGE_NAME_EN = "Kantang Industrial and Community Education College";
export const LIBRARY_NAME = "ห้องสมุดวิทยาลัยการอาชีพกันตัง";
export const SYSTEM_NAME = "ระบบยืม–คืนหนังสือห้องสมุดออนไลน์";

/** บทบาทผู้ใช้งานในระบบ */
export const ROLES = {
  STUDENT: "student",
  ADMIN: "admin",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

/** แผนกวิชาในวิทยาลัย (ใช้ใน Dropdown ข้อมูลนักศึกษา) */
export const DEPARTMENTS = [
  "แผนกวิชาช่างยนต์",
  "แผนกวิชาช่างไฟฟ้ากำลัง",
  "แผนกวิชาการบัญชี",
  "แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล",
  "แผนกวิชาธุรกิจค้าปลีก",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

/** ระดับชั้นที่เปิดสอน */
export const LEVELS = ["ปวช.", "ปวส."] as const;

export type Level = (typeof LEVELS)[number];

/** หมวดหมู่หนังสือในคลัง */
export const BOOK_CATEGORIES = [
  "คอมพิวเตอร์และดิจิทัล",
  "ช่างอุตสาหกรรม",
  "บัญชีและการตลาด",
  "ความรู้ทั่วไป",
] as const;

export type BookCategory = (typeof BOOK_CATEGORIES)[number];

/** ชื่อเดิม (คงไว้เพื่อความเข้ากันได้กับโมดูลอื่น) */
export const CATEGORIES = BOOK_CATEGORIES;

/** กติกาห้องสมุด */
export const MAX_ACTIVE_BORROWS = 3;
export const LOAN_PERIOD_DAYS = 7;
export const LOAN_DAYS = LOAN_PERIOD_DAYS;
export const FINE_PER_DAY = 5;

/** รูปแบบการปกปิดเลขบัตรประชาชนที่แสดงต่อผู้ใช้ทุกจุด */
export const MASKED_NATIONAL_ID = "x-xxxx-xxxxx-xx-x";

/** สถานะที่ถือว่าเป็นรายการที่ยังไม่สิ้นสุด (นับรวมโควตาการยืม 3 เล่ม) */
export const LIMIT_STATUSES = ["pending", "borrowed", "overdue"] as const;

/** สถานะที่ตัดสต็อกหนังสือออกจากคลังแล้ว */
export const ACTIVE_BORROW_STATUSES = ["borrowed", "overdue"] as const;

/** ชื่อเดิมของสถานะที่หนังสือถูกยืมอยู่ออกไป */
export const OCCUPYING_STATUSES = ACTIVE_BORROW_STATUSES;

export type BorrowStatus = "pending" | "borrowed" | "overdue" | "returned" | "rejected";

/** ชนิดไฟล์และขนาดสูงสุดของรูปปกหนังสือที่อัปโหลดได้ */
export const ALLOWED_COVER_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_COVER_SIZE_BYTES = 2 * 1024 * 1024;

type StatusMeta = {
  label: string;
  badge: string;
  dot: string;
};

/** สีและป้ายกำกับสถานะการยืม–คืน (Tailwind classes แบบ static เพื่อให้ JIT ตรวจจับได้) */
export const STATUS_META: Record<string, StatusMeta> = {
  pending: {
    label: "รออนุมัติ",
    badge: "bg-status-amber text-status-amberText",
    dot: "bg-[#D97706]",
  },
  borrowed: {
    label: "กำลังยืม",
    badge: "bg-status-blue text-status-blueText",
    dot: "bg-[#0284C7]",
  },
  overdue: {
    label: "เกินกำหนด",
    badge: "bg-status-red text-status-redText",
    dot: "bg-[#DC2626]",
  },
  returned: {
    label: "คืนแล้ว",
    badge: "bg-[#77897F]/15 text-[#4F6258] dark:bg-[#77897F]/25 dark:text-[#D9E4DD]",
    dot: "bg-[#77897F]",
  },
  rejected: {
    label: "ไม่อนุมัติ",
    badge: "bg-status-red text-status-redText",
    dot: "bg-[#B91C1C]",
  },
};

export const BORROW_TABS: { key: "all" | BorrowStatus; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "pending", label: "รออนุมัติ" },
  { key: "borrowed", label: "กำลังยืม" },
  { key: "overdue", label: "เกินกำหนด" },
  { key: "returned", label: "คืนแล้ว" },
  { key: "rejected", label: "ไม่อนุมัติ" },
];

export const ROLE_LABEL: Record<string, string> = {
  student: "นักศึกษา",
  admin: "ผู้ดูแลระบบ",
};
