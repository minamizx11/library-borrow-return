import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, readJsonBody, validationErrorResponse } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { performBorrowAction } from "@/lib/borrow-actions";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { ROLES } from "@/lib/constants";
import { borrowActionSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** POST /api/admin/borrows/[id]/reject — ปฏิเสธคำขอยืมพร้อมเหตุผล (Admin Only) */
export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const recordId = Number(rawId);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return errorResponse("ไม่พบรายการยืม–คืนที่ต้องการดำเนินการ", 404);
  }

  const rawBody = (await readJsonBody(request)) ?? {};
  const parsed = borrowActionSchema.safeParse({
    action: "reject",
    note: (rawBody as { note?: unknown }).note,
  });
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    await syncOverdueRecords();
    const result = await performBorrowAction({
      recordId,
      action: "reject",
      note: parsed.data.note,
      adminId: auth.session.userId,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return handleRouteError(error);
  }
}
