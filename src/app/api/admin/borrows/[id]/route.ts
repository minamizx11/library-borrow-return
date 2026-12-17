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

function parseRecordId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * PATCH /api/admin/borrows/[id] — ดำเนินการกับคำขอ/รายการยืม (เฉพาะผู้ดูแลระบบ)
 * body: { action: "approve" | "reject" | "return", note?: string }
 */
export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const recordId = parseRecordId(rawId);
  if (!recordId) return errorResponse("ไม่พบรายการยืม–คืนที่ต้องการดำเนินการ", 404);

  const body = await readJsonBody(request);
  if (!body) return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const parsed = borrowActionSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const { action, note } = parsed.data;

  try {
    await syncOverdueRecords();
    const result = await performBorrowAction({
      recordId,
      action,
      note,
      adminId: auth.session.userId,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return handleRouteError(error);
  }
}
