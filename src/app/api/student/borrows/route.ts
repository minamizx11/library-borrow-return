import { NextResponse } from "next/server";
import { AppError, errorResponse, handleRouteError, readJsonBody, validationErrorResponse } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { ACTIVE_BORROW_STATUSES, MAX_ACTIVE_BORROWS, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { borrowRequestSchema } from "@/lib/validation";
import { getLibrarySettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/student/borrows — นักศึกษาส่งคำขอยืมหนังสือ
 * ระบบยังไม่ตัดสต็อกจนกว่าผู้ดูแลระบบจะกดอนุมัติ
 */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.STUDENT);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body) return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const parsed = borrowRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    await syncOverdueRecords();
    const settings = await getLibrarySettings();

    const record = await prisma.$transaction(async (tx) => {
      const book = await tx.book.findUnique({ where: { id: parsed.data.bookId } });
      if (!book) throw new AppError("ไม่พบหนังสือเล่มนี้ในระบบ", 404);
      if (book.availableQty <= 0) {
        throw new AppError("หนังสือเล่มนี้ถูกยืมหมดแล้ว กรุณาเลือกเล่มอื่นหรือรอให้มีการคืน", 409);
      }

      // ต้องไม่ซ้ำกับหนังสือที่กำลังยืมหรือรออนุมัติอยู่
      const duplicate = await tx.borrowRecord.findFirst({
        where: {
          userId: auth.session.userId,
          bookId: book.id,
          status: { in: ["pending", ...ACTIVE_BORROW_STATUSES] },
        },
      });
      if (duplicate) {
        throw new AppError("คุณมีคำขอยืมหรือกำลังยืมหนังสือเล่มนี้อยู่แล้ว", 409);
      }

      // นับรวมคำขอที่รออนุมัติ เพื่อไม่ให้ยืมเกิน 3 เล่มพร้อมกัน
      const inUse = await tx.borrowRecord.count({
        where: {
          userId: auth.session.userId,
          status: { in: ["pending", ...ACTIVE_BORROW_STATUSES] },
        },
      });
      if (inUse >= settings.maxBorrowBooks) {
        throw new AppError(
          `คุณยืมหนังสือได้สูงสุด ${settings.maxBorrowBooks} เล่มพร้อมกัน (รวมคำขอที่รออนุมัติ) กรุณาคืนหนังสือหรือรอผลอนุมัติก่อนส่งคำขอใหม่`,
          409,
        );
      }
      if (settings.blockOnOverdue) {
        const overdueCount = await tx.borrowRecord.count({
          where: { userId: auth.session.userId, status: "overdue" },
        });
        if (overdueCount > 0) throw new AppError("คุณมีหนังสือเกินกำหนดคืน กรุณาคืนก่อนจึงจะยืมเพิ่มได้", 409);
      }
      if (settings.blockOnUnpaidFine) {
        const unpaidCount = await tx.borrowRecord.count({
          where: { userId: auth.session.userId, fineStatus: "unpaid", fineAmount: { gt: 0 } },
        });
        if (unpaidCount > 0) throw new AppError("คุณมีค่าปรับค้างชำระ กรุณาชำระหรือติดต่อเจ้าหน้าที่ก่อนยืมเพิ่ม", 409);
      }

      return tx.borrowRecord.create({
        data: {
          userId: auth.session.userId,
          bookId: book.id,
          status: "pending",
        },
        select: { id: true, status: true, book: { select: { title: true } } },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        message: `ส่งคำขอยืมเรื่อง “${record.book.title}” สำเร็จ กรุณารอผู้ดูแลระบบอนุมัติ`,
        recordId: record.id,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
