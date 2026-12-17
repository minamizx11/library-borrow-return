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
import { MASKED_NATIONAL_ID, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { studentStatusSchema, studentUpdateSchema, type StudentUpdateInput } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function parseStudentId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const studentSelect = {
  id: true,
  studentId: true,
  fullName: true,
  department: true,
  level: true,
  isActive: true,
} as const;

/**
 * PATCH /api/admin/students/[id] — แก้ไขข้อมูลนักศึกษา หรือสลับสถานะเปิด/ระงับการใช้งาน
 * - ส่งเฉพาะ { isActive: boolean } เพื่อเปิด/ระงับบัญชี
 * - ส่งข้อมูลทั่วไปเพื่อแก้ไข (เว้นเลขบัตรประชาชนว่าง = ใช้ค่าเดิม)
 */
export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const userId = parseStudentId(rawId);
  if (!userId) return errorResponse("ไม่พบนักศึกษาที่ต้องการแก้ไข", 404);

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const keys = Object.keys(body as Record<string, unknown>);
  const isStatusOnlyToggle = keys.length === 1 && keys[0] === "isActive";

  let toggleValue: boolean | null = null;
  let editData: StudentUpdateInput | null = null;

  if (isStatusOnlyToggle) {
    const parsed = studentStatusSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);
    toggleValue = parsed.data.isActive;
  } else {
    const parsed = studentUpdateSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);
    editData = parsed.data;
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: userId, role: ROLES.STUDENT },
        select: { id: true },
      });
      if (!existing) throw new AppError("ไม่พบนักศึกษาที่ต้องการแก้ไข", 404);

      if (toggleValue !== null) {
        return tx.user.update({
          where: { id: userId },
          data: { isActive: toggleValue },
          select: studentSelect,
        });
      }

      if (!editData) throw new AppError("รูปแบบข้อมูลไม่ถูกต้อง", 400);

      const duplicateStudent = await tx.user.findFirst({
        where: { studentId: editData.studentId, id: { not: userId } },
        select: { id: true },
      });
      if (duplicateStudent) throw new AppError(`รหัสนักศึกษา ${editData.studentId} ถูกใช้กับบัญชีอื่นแล้ว`, 409);

      if (editData.nationalId) {
        const duplicateNational = await tx.user.findFirst({
          where: { nationalId: editData.nationalId, id: { not: userId } },
          select: { id: true },
        });
        if (duplicateNational) throw new AppError("เลขบัตรประชาชนนี้ถูกใช้กับบัญชีอื่นในระบบแล้ว", 409);
      }

      return tx.user.update({
        where: { id: userId },
        data: {
          studentId: editData.studentId,
          fullName: editData.fullName,
          department: editData.department,
          level: editData.level,
          // หากไม่ได้กรอกเลขบัตรประชาชนใหม่ ให้คงค่าเดิมในฐานข้อมูล
          ...(editData.nationalId ? { nationalId: editData.nationalId } : {}),
          ...(typeof editData.isActive === "boolean" ? { isActive: editData.isActive } : {}),
        },
        select: studentSelect,
      });
    });

    const message = isStatusOnlyToggle
      ? user.isActive
        ? `เปิดใช้งานบัญชีของ “${user.fullName}” เรียบร้อยแล้ว`
        : `ระงับการใช้งานบัญชีของ “${user.fullName}” เรียบร้อยแล้ว`
      : `บันทึกการแก้ไขข้อมูล “${user.fullName}” สำเร็จ`;

    return NextResponse.json({
      ok: true,
      message,
      student: { ...user, nationalIdMasked: MASKED_NATIONAL_ID },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) return errorResponse("รหัสนักศึกษาหรือเลขบัตรประชาชนนี้มีอยู่ในระบบแล้ว", 409);
    return handleRouteError(error);
  }
}

/** DELETE /api/admin/students/[id] — ลบนักศึกษา (ลบได้เฉพาะคนที่ยังไม่มีประวัติการยืม–คืน) */
export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const userId = parseStudentId(rawId);
  if (!userId) return errorResponse("ไม่พบนักศึกษาที่ต้องการลบ", 404);

  try {
    const deletedName = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: userId, role: ROLES.STUDENT },
        select: { id: true, fullName: true },
      });
      if (!existing) throw new AppError("ไม่พบนักศึกษาที่ต้องการลบ", 404);

      const historyCount = await tx.borrowRecord.count({ where: { userId } });
      if (historyCount > 0) {
        throw new AppError(
          `ไม่สามารถลบ “${existing.fullName}” ได้ เนื่องจากมีประวัติการยืม–คืนในระบบแล้ว ${historyCount} รายการ แนะนำให้ใช้การระงับการใช้งานแทน`,
          409,
        );
      }

      await tx.user.delete({ where: { id: userId } });
      return existing.fullName;
    });

    return NextResponse.json({ ok: true, message: `ลบข้อมูลนักศึกษา “${deletedName}” ออกจากระบบเรียบร้อยแล้ว` });
  } catch (error) {
    return handleRouteError(error);
  }
}
