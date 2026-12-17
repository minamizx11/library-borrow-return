import { MASKED_NATIONAL_ID } from "./constants";

/** รูปแบบเลขบัตรประชาชนที่ปกปิดแล้ว (แสดงผลทุกจุดบนหน้าเว็บ) */
export const NATIONAL_ID_MASK = MASKED_NATIONAL_ID;

/**
 * ปกปิดเลขบัตรประชาชนสำหรับแสดงผลบนหน้าเว็บทุกจุด
 * ไม่ว่าค่าต้นทางจะเป็นอะไร ระบบจะแสดงรูปแบบกลาง x-xxxx-xxxxx-xx-x เสมอ
 * เพื่อไม่ให้เลขบัตรประชาชน 13 หลักรั่วไหลออกสู่หน้าจอหรือ API
 */
export function maskNationalId(value?: string | null): string | null {
  if (!value) return null;
  return MASKED_NATIONAL_ID;
}

/** ลบอักขระที่ไม่ใช่ตัวเลขออก (ใช้กับช่องกรอกเลขบัตรประชาชน/รหัสนักศึกษา) */
export function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

/** ทำความสะอาดเลขบัตรประชาชน: ตัดขีด เว้นวรรค และอักขระอื่นที่ไม่ใช่ตัวเลข */
export function normalizeNationalId(value: string): string {
  return value.replace(/\D+/g, "");
}

/** ตัดคำนำหน้าชื่อเพื่อใช้แสดงอักษรย่อใน avatar */
export function getInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/^(นาย|นางสาว|นาง|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/u, "")
    .trim();
  const source = cleaned || fullName.trim();
  if (!source) return "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (Array.from(parts[0])[0] ?? "") + (Array.from(parts[1])[0] ?? "");
  }
  return Array.from(source).slice(0, 1).join("");
}
