import { FINE_PER_DAY, type BorrowStatus } from "./constants";
import { calendarDaysBetween } from "./date";

export type StatusMeta = {
  label: string;
  /** คลาสพื้นหลัง + ตัวอักษร của Badge ตาม ui-ux.md */
  badgeClass: string;
  /** คลาสจุดสีนำหน้าสถานะ */
  dotClass: string;
};

/** ข้อความและสีของแต่ละสถานะการยืม–คืน */
export const BORROW_STATUS_META: Record<BorrowStatus, StatusMeta> = {
  pending: {
    label: "รออนุมัติ",
    badgeClass: "bg-status-amber text-status-amberText",
    dotClass: "bg-amber-500",
  },
  borrowed: {
    label: "กำลังยืม",
    badgeClass: "bg-status-blue text-status-blueText",
    dotClass: "bg-sky-600",
  },
  overdue: {
    label: "เกินกำหนด",
    badgeClass: "bg-status-red text-status-redText",
    dotClass: "bg-red-600",
  },
  returned: {
    label: "คืนแล้ว",
    badgeClass: "bg-status-green text-status-greenText",
    dotClass: "bg-green-600",
  },
  rejected: {
    label: "ไม่อนุมัติ",
    badgeClass: "bg-status-red text-status-redText",
    dotClass: "bg-red-600",
  },
};

export function isBorrowStatus(value: string): value is BorrowStatus {
  return value in BORROW_STATUS_META;
}

/**
 * จำนวนวันที่เหลือก่อนครบกำหนด (ตามปฏิทินไทย)
 * - ค่าบวก = ยังเหลืออีกหลายวัน
 * - 0 = ครบกำหนดวันนี้
 * - ค่าลบ = เลยกำหนดมาแล้ว |ค่าลบ| วัน
 */
export function daysUntilDue(dueDate: Date | string | null | undefined, now: Date = new Date()): number {
  if (!dueDate) return 0;
  return calendarDaysBetween(dueDate, now);
}

/** จำนวนวันเกินกำหนด (0 ถ้ายังไม่เกินหรือไม่มีกำหนดคืน) */
export function getOverdueDays(dueDate: Date | string | null | undefined, now: Date = new Date()): number {
  if (!dueDate) return 0;
  return Math.max(0, -daysUntilDue(dueDate, now));
}

/** ค่าปรับกรณีคืนเกินกำหนด = จำนวนวันที่เกิน × 5 บาท */
export function calculateFine(
  dueDate: Date | string | null | undefined,
  returnedAt: Date | string | null | undefined,
  finePerDay = FINE_PER_DAY,
): number {
  if (!dueDate || !returnedAt) return 0;
  const daysLate = Math.max(0, calendarDaysBetween(returnedAt, dueDate));
  return daysLate * finePerDay;
}

/**
 * ค่าปรับของรายการยืม:
 * - คืนแล้ว  : ใช้ค่าปรับที่บันทึกไว้ตอนรับคืน
 * - เกินกำหนด: ประมาณการค่าปรับ ณ วันนี้ (หากคืนวันนี้)
 * - อื่น ๆ   : 0 บาท
 */
export function getFineAmount(
  record: { status: string; dueDate?: Date | string | null; fineAmount?: number | null },
  now: Date = new Date(),
): number {
  if (record.status === "returned") return record.fineAmount ?? 0;
  if (record.status === "overdue" || record.status === "borrowed") {
    return getOverdueDays(record.dueDate, now) * FINE_PER_DAY;
  }
  return 0;
}

/**
 * เวลาที่ใช้เรียงลำดับ "รายการเคลื่อนไหวล่าสุด"
 * เลือกเวลาที่สื่อถึงเหตุการณ์จริงของแต่ละสถานะ (ไม่ใช้ updated_at เพราะการปรับเป็น overdue อัตโนมัติจะทำให้เวลาเพี้ยน)
 */
export function getActivityDate(record: {
  status: string;
  borrowDate?: Date | string | null;
  returnedAt?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
}): Date {
  const pick = (value: Date | string | null | undefined) => (value ? new Date(value) : null);
  let date: Date | null = null;
  if (record.status === "returned") date = pick(record.returnedAt) ?? pick(record.updatedAt);
  else if (record.status === "rejected") date = pick(record.updatedAt) ?? pick(record.createdAt);
  else if (record.status === "borrowed" || record.status === "overdue") date = pick(record.borrowDate) ?? pick(record.updatedAt);
  else date = pick(record.createdAt) ?? pick(record.updatedAt);
  return date ?? new Date(0);
}

/** ข้อความสรุปจำนวนวันคงเหลือ/เกินกำหนด */
export function describeDueDate(
  status: string,
  dueDate: Date | string | null | undefined,
  now: Date = new Date(),
): string | null {
  if (!dueDate) return null;
  if (status === "returned" || status === "rejected" || status === "pending") return null;
  const remaining = daysUntilDue(dueDate, now);
  if (remaining > 1) return `เหลืออีก ${remaining} วัน`;
  if (remaining === 1) return "เหลืออีก 1 วัน";
  if (remaining === 0) return "ครบกำหนดคืนวันนี้";
  if (status === "overdue" || remaining < 0) return `เกินกำหนดแล้ว ${Math.abs(remaining)} วัน`;
  return null;
}
