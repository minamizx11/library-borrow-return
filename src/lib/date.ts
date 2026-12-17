import { FINE_PER_DAY } from "./constants";

/**
 * ตัวช่วยจัดการวันและเวลาโดยอิงเขตเวลาไทย (Asia/Bangkok, UTC+7)
 * ใช้คำนวณวันครบกำหนด ค่าปรับ และแสดงผลวันที่แบบไทย (ปีพุทธศักราช)
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const BKK_OFFSET_MS = 7 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** เวลาตี 0 ของวันตามเวลาไทย (คืนค่าเป็น timestamp UTC) */
export function startOfBangkokDay(date: Date): number {
  return Math.floor((date.getTime() + BKK_OFFSET_MS) / DAY_MS) * DAY_MS - BKK_OFFSET_MS;
}

/** เวลาตี 0 ของวันนี้ตามเวลาไทย ในรูปแบบ Date */
export function startOfTodayBangkok(now: Date = new Date()): Date {
  return new Date(startOfBangkokDay(now));
}

/** จำนวนวันตามปฏิทินไทยจาก earlier ไป later (บวกเมื่อ later อยู่หลัง earlier) */
export function daysBetweenBangkok(later: Date, earlier: Date): number {
  return Math.round((startOfBangkokDay(later) - startOfBangkokDay(earlier)) / DAY_MS);
}

/**
 * จำนวนวันตามปฏิทินระหว่างสองวันโดยยึดเวลาไทย
 * บวกเมื่อ `later` อยู่หลัง `earlier` (เช่น ส่ง returnedAt เป็น later, dueDate เป็น earlier → จำนวนวันที่คืนช้า)
 */
export function calendarDaysBetween(later: Date | string, earlier: Date | string): number {
  const laterDate = toDate(later);
  const earlierDate = toDate(earlier);
  if (!laterDate || !earlierDate) return 0;
  return daysBetweenBangkok(laterDate, earlierDate);
}

/** จำนวนวันที่เกินกำหนดคืน (0 หากยังไม่เกินกำหนด) */
export function getOverdueDays(dueDate: Date | null | undefined, at: Date = new Date()): number {
  if (!dueDate) return 0;
  return Math.max(0, daysBetweenBangkok(at, dueDate));
}

/** ค่าปรับอัตโนมัติ: วันละ 5 บาท นับเฉพาะวันที่คืนเกินกำหนด (ตามปฏิทินไทย) */
export function calculateFine(dueDate: Date | null | undefined, returnedAt: Date): number {
  if (!dueDate) return 0;
  return getOverdueDays(dueDate, returnedAt) * FINE_PER_DAY;
}

const dateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const longDateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const timeFormatter = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Bangkok",
});

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type ThaiDateFormatStyle = "short" | "long";

/** เช่น 17 ธ.ค. 2569 (short) หรือ 17 ธันวาคม 2569 (long) */
export function formatThaiDate(
  value: Date | string | null | undefined,
  style: ThaiDateFormatStyle = "short",
): string {
  const d = toDate(value);
  if (!d) return "-";
  return style === "long" ? longDateFormatter.format(d) : dateFormatter.format(d);
}

/** เช่น 17 ธันวาคม 2569 */
export function formatThaiDateLong(value: Date | string | null | undefined): string {
  return formatThaiDate(value, "long");
}

/** เช่น 17 ธ.ค. 2569 เวลา 14:30 */
export function formatThaiDateTime(value: Date | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "-";
  return `${dateFormatter.format(d)} เวลา ${timeFormatter.format(d)}`;
}

/** เช่น 14:30 */
export function formatThaiTime(value: Date | string | null | undefined): string {
  const d = toDate(value);
  return d ? timeFormatter.format(d) : "-";
}

/** คีย์วันที่ตามเวลาไทย รูปแบบ YYYY-MM-DD (ใช้จัดกลุ่มสถิติรายวัน) */
export function bangkokDayKey(value: Date): string {
  return new Date(value.getTime() + BKK_OFFSET_MS).toISOString().slice(0, 10);
}

/** รายการวันย้อนหลัง `count` วันตามเวลาไทย เรียงจากอดีตไปถึงวันนี้ */
export function getRecentBangkokDays(count: number, now: Date = new Date()): { key: string; date: Date }[] {
  const todayStart = startOfTodayBangkok(now);
  const days: { key: string; date: Date }[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(todayStart.getTime() - i * DAY_MS);
    days.push({ key: bangkokDayKey(date), date });
  }
  return days;
}

/** ปี ค.ศ. และเดือน (0–11) ตามเวลาไทย */
export function bangkokYearMonth(value: Date): { year: number; month: number } {
  const d = new Date(value.getTime() + BKK_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

/** ปีปัจจุบันแบบพุทธศักราชตามเวลาไทย */
export function getCurrentBuddhistYear(now: Date = new Date()): number {
  return bangkokYearMonth(now).year + 543;
}

/** เวลา 00:00 น. ของวันที่ 1 มกราคม ปี ค.ศ. ที่ระบุ ตามเวลาไทย */
export function bangkokYearStart(gregorianYear: number): Date {
  return new Date(Date.UTC(gregorianYear, 0, 1) - BKK_OFFSET_MS);
}

/** เวลา 00:00 น. ของวันที่ 1 ของเดือน (0–11) ปี ค.ศ. ที่ระบุ ตามเวลาไทย */
export function bangkokMonthStart(gregorianYear: number, monthIndex: number): Date {
  return new Date(Date.UTC(gregorianYear, monthIndex, 1) - BKK_OFFSET_MS);
}

export const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

export const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const numberFormatter = new Intl.NumberFormat("th-TH");

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}
