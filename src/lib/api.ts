import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";

export { AppError } from "./errors";

/** แปลง error ทั้งหมดให้เป็น JSON ภาษาไทยที่หน้าบ้านนำไปแสดงต่อได้ */
export function apiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    return validationErrorResponse(error);
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = String(error.meta?.target ?? "");
      let message = "ข้อมูลนี้มีอยู่ในระบบแล้ว กรุณาตรวจสอบอีกครั้ง";
      if (target.includes("book_code") || target.includes("bookCode")) {
        message = "รหัสหนังสือนี้ถูกใช้งานแล้ว กรุณาใช้รหัสอื่น";
      } else if (target.includes("student_id") || target.includes("studentId")) {
        message = "รหัสนักศึกษานี้มีอยู่ในระบบแล้ว";
      } else if (target.includes("national_id") || target.includes("nationalId")) {
        message = "เลขบัตรประชาชนนี้มีอยู่ในระบบแล้ว";
      } else if (target.includes("username")) {
        message = "ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว";
      }
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (error.code === "P2003") {
      return NextResponse.json(
        { error: "ไม่สามารถดำเนินการได้ เนื่องจากมีข้อมูลอื่นในระบบอ้างอิงอยู่" },
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json({ error: "ไม่พบข้อมูลที่ต้องการดำเนินการ อาจถูกลบไปแล้ว" }, { status: 404 });
    }
  }

  console.error("[API_ERROR]", error);
  return NextResponse.json(
    { error: "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง" },
    { status: 500 }
  );
}

/** สร้าง Response ข้อผิดพลาดภาษาไทยพร้อม HTTP status */
export function errorResponse(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/** แปลง ZodError เป็นข้อความรายฟิลด์ (fieldErrors) และข้อความสรุป */
export function validationErrorResponse(error: ZodError): NextResponse {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "form";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  const firstMessage = error.issues[0]?.message ?? "ข้อมูลที่ส่งมาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง";
  return NextResponse.json({ error: firstMessage, fieldErrors }, { status: 400 });
}

/** ตรวจสอบว่าเป็นข้อผิดพลาดรหัสซ้ำ (Unique constraint) ของ Prisma หรือไม่ */
export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** ตัวช่วยรวมการจัดการ error ของ API Route Handler */
export function handleRouteError(error: unknown): NextResponse {
  return apiError(error);
}

/** อ่าน JSON body แบบปลอดภัย (คืนค่า null หากอ่านหรือ parse ไม่ได้) */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
