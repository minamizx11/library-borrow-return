import { NextResponse } from "next/server";
import { errorResponse, handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { LIMIT_STATUSES, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/students/lookup?studentId=6601100001 — ตรวจสอบนักศึกษาด้วยรหัสนักศึกษา (Admin Only)
 * ใช้กับ Modal "สแกนบาร์โค้ด" เพื่อยืมด่วน ไม่ส่งเลขบัตรประชาชนกลับไป
 */
export async function GET(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const studentId = (new URL(request.url).searchParams.get("studentId") ?? "").trim().slice(0, 10);
  if (!/^\d{10}$/.test(studentId)) {
    return errorResponse("รหัสนักศึกษาต้องเป็นตัวเลข 10 หลัก", 400);
  }

  try {
    const student = await prisma.user.findUnique({
      where: { studentId },
      select: { id: true, role: true, studentId: true, fullName: true, department: true, level: true, isActive: true },
    });
    if (!student || student.role !== ROLES.STUDENT) {
      return errorResponse("ไม่พบนักศึกษาตามรหัสนักศึกษาที่ระบุ กรุณาตรวจสอบอีกครั้ง", 404);
    }

    const activeCount = await prisma.borrowRecord.count({
      where: { userId: student.id, status: { in: [...LIMIT_STATUSES] } },
    });

    return NextResponse.json({
      ok: true,
      student: {
        id: student.id,
        studentId: student.studentId,
        fullName: student.fullName,
        department: student.department,
        level: student.level,
        isActive: student.isActive,
        activeCount,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
