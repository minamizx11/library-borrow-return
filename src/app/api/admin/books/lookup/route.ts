import { NextResponse } from "next/server";
import { errorResponse, handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { FINE_PER_DAY, ROLES } from "@/lib/constants";
import { getOverdueDays } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { serializeBook } from "@/lib/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/books/lookup?code=BK-001 — ค้นหาหนังสือด้วยรหัสบาร์โค้ด/รหัสหนังสือแบบตรงตัว (Admin Only)
 * ใช้กับ Modal "สแกนบาร์โค้ด" ในแดชบอร์ด เพื่อยืม–คืนด่วน พร้อมรายการที่กำลังยืมอยู่ของหนังสือเล่มนั้น
 */
export async function GET(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const code = (new URL(request.url).searchParams.get("code") ?? "").trim().toUpperCase().slice(0, 20);
  if (!code) return errorResponse("กรุณายิงบาร์โค้ดหรือพิมพ์รหัสหนังสือ", 400);

  try {
    const book = await prisma.book.findUnique({ where: { bookCode: code } });
    if (!book) {
      return errorResponse("ไม่พบหนังสือตามรหัสนี้ กรุณาตรวจสอบรหัสหนังสือหรือบาร์โค้ดอีกครั้ง", 404);
    }

    const activeRaw = await prisma.borrowRecord.findMany({
      where: { bookId: book.id, status: { in: ["borrowed", "overdue"] } },
      include: {
        user: { select: { id: true, fullName: true, studentId: true, department: true, level: true } },
        approver: { select: { fullName: true } },
      },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }],
    });

    const now = new Date();
    const activeBorrows = activeRaw.map((record) => {
      const overdueDays = getOverdueDays(record.dueDate, now);
      return {
        id: record.id,
        status: record.status,
        borrowDate: record.borrowDate,
        dueDate: record.dueDate,
        overdueDays,
        estimatedFine: overdueDays * FINE_PER_DAY,
        student: {
          id: record.user.id,
          fullName: record.user.fullName,
          studentId: record.user.studentId,
          department: record.user.department,
          level: record.user.level,
        },
        approverName: record.approver?.fullName ?? null,
      };
    });

    return NextResponse.json({ ok: true, book: serializeBook(book), activeBorrows });
  } catch (error) {
    return handleRouteError(error);
  }
}
