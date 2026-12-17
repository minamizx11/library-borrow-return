import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { MASKED_NATIONAL_ID } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/me — ข้อมูลผู้ใช้ปัจจุบัน (ไม่รวมเลขบัตรประชาชนจริง) */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        username: user.username,
        studentId: user.studentId,
        department: user.department,
        level: user.level,
        nationalIdMasked: user.nationalId ? MASKED_NATIONAL_ID : null,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
