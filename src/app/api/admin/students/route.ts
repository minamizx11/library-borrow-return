import { NextResponse } from "next/server";
import {
  AppError,
  errorResponse,
  handleRouteError,
  isUniqueConstraintError,
  readJsonBody,
  validationErrorResponse,
} from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { LIMIT_STATUSES, MASKED_NATIONAL_ID, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { studentCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/students — รายชื่อนักศึกษาพร้อมจำนวนประวัติการยืม (Admin Only) */
export async function GET() {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    const [students, activeGroups] = await Promise.all([
      prisma.user.findMany({
        where: { role: ROLES.STUDENT },
        orderBy: { studentId: "asc" },
        include: { _count: { select: { borrowRecords: true } } },
      }),
      prisma.borrowRecord.groupBy({
        by: ["userId"],
        where: { status: { in: [...LIMIT_STATUSES] } },
        _count: { _all: true },
      }),
    ]);

    const activeMap = new Map(activeGroups.map((group) => [group.userId, group._count._all]));

    const safeStudents = students.map((student) => ({
      id: student.id,
      role: student.role,
      fullName: student.fullName,
      studentId: student.studentId,
      department: student.department,
      level: student.level,
      nationalIdMasked: student.nationalId ? MASKED_NATIONAL_ID : null,
      isActive: student.isActive,
      createdAt: student.createdAt,
      borrowCount: student._count.borrowRecords,
      activeCount: activeMap.get(student.id) ?? 0,
    }));

    return NextResponse.json({ ok: true, students: safeStudents });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/admin/students — เพิ่มข้อมูลนักศึกษา (สำหรับใช้ตรวจสอบตอนเข้าสู่ระบบ) */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const parsed = studentCreateSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const data = parsed.data;

  try {
    const duplicateStudent = await prisma.user.findUnique({ where: { studentId: data.studentId }, select: { id: true } });
    if (duplicateStudent) throw new AppError(`รหัสนักศึกษา ${data.studentId} มีอยู่ในระบบแล้ว`, 409);

    const duplicateNational = await prisma.user.findUnique({ where: { nationalId: data.nationalId }, select: { id: true } });
    if (duplicateNational) throw new AppError("เลขบัตรประชาชนนี้ถูกใช้กับบัญชีอื่นในระบบแล้ว", 409);

    const created = await prisma.user.create({
      data: {
        role: ROLES.STUDENT,
        studentId: data.studentId,
        nationalId: data.nationalId,
        fullName: data.fullName,
        department: data.department,
        level: data.level,
        isActive: true,
      },
      select: { id: true, studentId: true, fullName: true, department: true, level: true, isActive: true },
    });

    // ไม่ส่งเลขบัตรประชาชนจริงกลับไปใน API Response
    return NextResponse.json(
      {
        ok: true,
        message: `เพิ่มนักศึกษา “${created.fullName}” สำเร็จ`,
        student: { ...created, nationalIdMasked: MASKED_NATIONAL_ID, borrowCount: 0, activeCount: 0 },
      },
      { status: 201 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) return errorResponse("รหัสนักศึกษาหรือเลขบัตรประชาชนนี้มีอยู่ในระบบแล้ว", 409);
    return handleRouteError(error);
  }
}
