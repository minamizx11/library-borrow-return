import { z } from "zod";
import {
  ALLOWED_COVER_TYPES,
  BOOK_CATEGORIES,
  DEPARTMENTS,
  LEVELS,
  MAX_COVER_SIZE_BYTES,
} from "./constants";
import { normalizeNationalId } from "./mask";

/** แปลงค่าว่างจากฟอร์มให้เป็น undefined */
const emptyToUndefined = (value: unknown) => {
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
};

const coverUrlSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .max(500, "ลิงก์รูปปกต้องไม่เกิน 500 ตัวอักษร")
    .refine(
      (value) =>
        /^https?:\/\/[^\s]+$/i.test(value) ||
        /^\/(covers|uploads\/covers)\/[A-Za-z0-9._-]+$/.test(value),
      "ลิงก์รูปปกต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น",
    )
    .optional(),
);

const optionalText = (max: number, label: string) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max, `${label}ต้องไม่เกิน ${max} ตัวอักษร`).optional());

const optionalInt = (min: number, max: number, label: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: `${label}ต้องเป็นตัวเลข` })
      .int(`${label}ต้องเป็นจำนวนเต็ม`)
      .min(min, `${label}ต้องไม่น้อยกว่า ${min}`)
      .max(max, `${label}ต้องไม่เกิน ${max}`)
      .optional(),
  );

export const nationalIdRequiredSchema = z
  .string({ required_error: "กรุณากรอกเลขบัตรประชาชน", invalid_type_error: "กรุณากรอกเลขบัตรประชาชน" })
  .trim()
  .transform((value) => normalizeNationalId(value))
  .pipe(z.string().regex(/^\d{13}$/, "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก"));

export const nationalIdOptionalSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .transform((value) => normalizeNationalId(value))
    .pipe(z.string().regex(/^\d{13}$/, "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก"))
    .optional(),
);

/* ---------------------------------- เข้าสู่ระบบ ---------------------------------- */

export const studentLoginSchema = z.object({
  studentId: z
    .string({ required_error: "กรุณากรอกรหัสนักศึกษา" })
    .trim()
    .regex(/^\d{10}$/, "รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก"),
  nationalId: nationalIdRequiredSchema,
});

export const adminLoginSchema = z.object({
  username: z
    .string({ required_error: "กรุณากรอกชื่อผู้ใช้" })
    .trim()
    .min(1, "กรุณากรอกชื่อผู้ใช้")
    .max(50, "ชื่อผู้ใช้ต้องไม่เกิน 50 ตัวอักษร"),
  password: z
    .string({ required_error: "กรุณากรอกรหัสผ่าน" })
    .min(1, "กรุณากรอกรหัสผ่าน")
    .max(100, "รหัสผ่านต้องไม่เกิน 100 ตัวอักษร"),
});

/* ----------------------------------- หนังสือ ----------------------------------- */

export const bookSchema = z.object({
  bookCode: z
    .string({ required_error: "กรุณากรอกรหัสหนังสือ" })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, "รหัสหนังสือใช้ตัวอักษรอังกฤษ ตัวเลข หรือขีดกลาง 2–20 ตัว เช่น BK-015"),
  title: z
    .string({ required_error: "กรุณากรอกชื่อหนังสือ" })
    .trim()
    .min(1, "กรุณากรอกชื่อหนังสือ")
    .max(200, "ชื่อหนังสือต้องไม่เกิน 200 ตัวอักษร"),
  author: z
    .string({ required_error: "กรุณากรอกชื่อผู้แต่ง" })
    .trim()
    .min(1, "กรุณากรอกชื่อผู้แต่ง")
    .max(150, "ชื่อผู้แต่งต้องไม่เกิน 150 ตัวอักษร"),
  category: z.enum(BOOK_CATEGORIES, {
    errorMap: () => ({ message: "กรุณาเลือกหมวดหมู่หนังสือจากรายการ" }),
  }),
  description: z
    .string({ required_error: "กรุณากรอกเรื่องย่อ" })
    .trim()
    .min(10, "เรื่องย่อต้องมีอย่างน้อย 10 ตัวอักษร")
    .max(3000, "เรื่องย่อต้องไม่เกิน 3,000 ตัวอักษร"),
  shelfLocation: z
    .string({ required_error: "กรุณากรอกตำแหน่งชั้นวาง" })
    .trim()
    .min(1, "กรุณากรอกตำแหน่งชั้นวาง")
    .max(100, "ตำแหน่งชั้นวางต้องไม่เกิน 100 ตัวอักษร"),
  publisher: optionalText(150, "สำนักพิมพ์"),
  publishedYear: optionalInt(2500, new Date().getFullYear() + 544, "ปีที่พิมพ์ (พ.ศ.)"),
  pages: optionalInt(1, 10000, "จำนวนหน้า"),
  totalQty: z.coerce
    .number({ required_error: "กรุณากรอกจำนวนเล่ม", invalid_type_error: "จำนวนเล่มต้องเป็นตัวเลข" })
    .int("จำนวนเล่มต้องเป็นจำนวนเต็ม")
    .min(1, "จำนวนเล่มต้องมีอย่างน้อย 1 เล่ม")
    .max(999, "จำนวนเล่มต้องไม่เกิน 999 เล่ม"),
  coverUrl: coverUrlSchema,
});

export type BookInput = z.infer<typeof bookSchema>;

/* ----------------------------------- นักศึกษา ----------------------------------- */

const studentBaseFields = {
  studentId: z
    .string({ required_error: "กรุณากรอกรหัสนักศึกษา" })
    .trim()
    .regex(/^\d{10}$/, "รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก"),
  fullName: z
    .string({ required_error: "กรุณากรอกชื่อ–นามสกุล" })
    .trim()
    .min(2, "กรุณากรอกชื่อ–นามสกุล")
    .max(150, "ชื่อ–นามสกุลต้องไม่เกิน 150 ตัวอักษร"),
  department: z.enum(DEPARTMENTS, {
    errorMap: () => ({ message: "กรุณาเลือกแผนกวิชาจากรายการ" }),
  }),
  level: z.enum(LEVELS, {
    errorMap: () => ({ message: "กรุณาเลือกระดับชั้น (ปวช. หรือ ปวส.)" }),
  }),
};

export const studentCreateSchema = z.object({
  ...studentBaseFields,
  nationalId: nationalIdRequiredSchema,
});

export const studentUpdateSchema = z.object({
  ...studentBaseFields,
  nationalId: nationalIdOptionalSchema,
  isActive: z.boolean().optional(),
});

/** ใช้สำหรับสลับสถานะเปิด/ระงับการใช้งานบัญชีนักศึกษาโดยเฉพาะ */
export const studentStatusSchema = z.object({
  isActive: z.boolean({
    required_error: "กรุณาระบุสถานะการใช้งาน",
    invalid_type_error: "สถานะการใช้งานไม่ถูกต้อง",
  }),
});

export type StudentCreateInput = z.infer<typeof studentCreateSchema>;
export type StudentUpdateInput = z.infer<typeof studentUpdateSchema>;

/* ----------------------------------- การยืม–คืน ----------------------------------- */

export const borrowRequestSchema = z.object({
  bookId: z.coerce.number().int().positive("ไม่พบหนังสือที่เลือก"),
});

export const walkInBorrowSchema = z.object({
  studentId: z
    .string({ required_error: "กรุณาเลือกรหัสนักศึกษา" })
    .trim()
    .regex(/^\d{10}$/, "รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก"),
  bookId: z.coerce.number().int().positive("กรุณาเลือกหนังสือ"),
  note: z.preprocess(emptyToUndefined, z.string().trim().max(300, "หมายเหตุต้องไม่เกิน 300 ตัวอักษร").optional()),
});

export const borrowActionSchema = z.object({
  action: z.enum(["approve", "reject", "return"], {
    errorMap: () => ({ message: "คำสั่งดำเนินการไม่ถูกต้อง" }),
  }),
  note: z.preprocess(emptyToUndefined, z.string().trim().max(300, "หมายเหตุต้องไม่เกิน 300 ตัวอักษร").optional()),
});

/* ----------------------------------- อัปโหลดรูปปก ----------------------------------- */

export function validateCoverFile(file: File): string | null {
  if (!ALLOWED_COVER_TYPES.includes(file.type as (typeof ALLOWED_COVER_TYPES)[number])) {
    return "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WEBP หรือ GIF เท่านั้น";
  }
  if (file.size > MAX_COVER_SIZE_BYTES) {
    return `ไฟล์รูปปกต้องมีขนาดไม่เกิน ${MAX_COVER_SIZE_BYTES / (1024 * 1024)} MB`;
  }
  if (file.size === 0) return "ไม่พบไฟล์รูปภาพ";
  return null;
}

