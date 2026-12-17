import { NextResponse } from "next/server";
import { errorResponse, handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { performBorrowAction } from "@/lib/borrow-actions";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { ROLES } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** POST /api/admin/borrows/[id]/return — รับคืนหนังสือและคำนวณค่าปรับอัตโนมัติ (Admin Only) */
export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const recordId = Number(rawId);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return errorResponse("ไม่พบรายการยืม–คืนที่ต้องการดำเนินการ", 404);
  }

  try {
    await syncOverdueRecords();
    const result = await performBorrowAction({
      recordId,
      action: "return",
      adminId: auth.session.userId,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return handleRouteError(error);
  }
}
