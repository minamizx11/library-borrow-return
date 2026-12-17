import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { errorResponse, readJsonBody, validationErrorResponse } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { adminLoginSchema, studentLoginSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/login
 * นักศึกษา: { type: "student", studentId, nationalId }
 * ผู้ดูแลระบบ: { type: "admin", username, password }
 */
export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const type = (body as { type?: unknown }).type;

  /* ------------------------------ นักศึกษา ------------------------------ */
  if (type === ROLES.STUDENT) {
    const parsed = studentLoginSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const user = await prisma.user.findUnique({
      where: { studentId: parsed.data.studentId },
      select: { id: true, role: true, isActive: true, fullName: true, nationalId: true },
    });

    const invalidMessage = "รหัสนักศึกษาหรือเลขบัตรประชาชนไม่ถูกต้อง";
    if (!user || user.role !== ROLES.STUDENT || !user.nationalId || user.nationalId !== parsed.data.nationalId) {
      return errorResponse(invalidMessage, 401);
    }
    if (!user.isActive) {
      return errorResponse("บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อเจ้าหน้าที่ห้องสมุด", 403);
    }

    await setSessionCookie({ userId: user.id, role: ROLES.STUDENT, name: user.fullName });
    return NextResponse.json({ ok: true, role: ROLES.STUDENT, redirectTo: "/books" });
  }

  /* ----------------------------- ผู้ดูแลระบบ ----------------------------- */
  if (type === ROLES.ADMIN) {
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const user = await prisma.user.findUnique({
      where: { username: parsed.data.username },
      select: { id: true, role: true, isActive: true, fullName: true, passwordHash: true },
    });

    const invalidMessage = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
    if (!user || user.role !== ROLES.ADMIN || !user.passwordHash) {
      return errorResponse(invalidMessage, 401);
    }
    const passwordMatches = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!passwordMatches) {
      return errorResponse(invalidMessage, 401);
    }
    if (!user.isActive) {
      return errorResponse("บัญชีผู้ดูแลระบบนี้ถูกระงับการใช้งาน", 403);
    }

    await setSessionCookie({ userId: user.id, role: ROLES.ADMIN, name: user.fullName });
    return NextResponse.json({ ok: true, role: ROLES.ADMIN, redirectTo: "/admin/dashboard" });
  }

  return errorResponse("ประเภทผู้ใช้งานไม่ถูกต้อง", 400);
}
