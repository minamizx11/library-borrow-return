import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { getStudentNotifications } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/student/notifications — รายการแจ้งเตือนฝั่งนักศึกษา
 */
export async function GET() {
  const auth = await requireApiRole(ROLES.STUDENT);
  if ("response" in auth) return auth.response;

  try {
    const data = await getStudentNotifications(auth.session.userId);
    return NextResponse.json({ ok: true, ...data });
  } catch (error) {
    return handleRouteError(error);
  }
}
