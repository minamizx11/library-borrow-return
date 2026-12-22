import { NextResponse } from "next/server";
import { AppError, errorResponse, handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { ROLES } from "@/lib/constants";
import { addDays, formatThaiDate, startOfTodayBangkok } from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** จำนวนครั้งสูงสุดที่ต่อเวลาได้ต่อรายการ */
const MAX_RENEW_COUNT = 1;

/**
 * POST /api/student/borrows/[id]/renew — นักศึกษาขอต่อเวลาการยืม (+borrowDays วัน)
 * เงื่อนไข: เป็นเจ้าของรายการ, status === "borrowed" (ยังไม่เกินกำหนด), renewCount < 1
 * อัปเดต dueDate เดิม + library_settings.borrowDays, renewCount + 1, renewedAt = now() ใน Transaction
 */
export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.STUDENT);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const recordId = Number(rawId);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return errorResponse("ไม่พบรายการยืม–คืนที่ต้องการต่อเวลา", 404);
  }

  try {
    // ปรับสถานะรายการที่เลยกำหนดคืนให้เป็น overdue ก่อนตรวจสอบสิทธิ์การต่อเวลา
    await syncOverdueRecords();

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const cutoff = startOfTodayBangkok(now);

      const settings = await tx.librarySetting.upsert({
        where: { id: 1 },
        create: { id: 1 },
        update: {},
      });
      const renewDays = settings.borrowDays > 0 ? settings.borrowDays : 7;

      // ตรวจสอบสิทธิ์เจ้าของรายการอย่างเข้มงวด (id + userId ของผู้ใช้ที่ล็อกอิน)
      const record = await tx.borrowRecord.findFirst({
        where: { id: recordId, userId: auth.session.userId },
        include: { book: { select: { title: true } } },
      });
      if (!record) {
        throw new AppError("ไม่พบรายการยืม–คืนนี้ หรือคุณไม่มีสิทธิ์ดำเนินการ", 404);
      }

      if (record.status === "overdue") {
        throw new AppError(
          "รายการนี้เกินกำหนดคืนแล้ว ไม่สามารถต่อเวลาได้ กรุณานำหนังสือมาคืนที่ห้องสมุดโดยเร็วที่สุด",
          409,
        );
      }
      if (record.status === "pending") {
        throw new AppError("คำขอยืมนี้ยังไม่ได้รับอนุมัติ จึงยังไม่สามารถต่อเวลาได้", 409);
      }
      if (record.status === "returned") {
        throw new AppError("รายการนี้คืนหนังสือแล้ว ไม่สามารถต่อเวลาได้", 409);
      }
      if (record.status === "rejected") {
        throw new AppError("คำขอนี้ไม่ได้รับอนุมัติ ไม่สามารถต่อเวลาได้", 409);
      }
      if (record.status !== "borrowed") {
        throw new AppError("ต่อเวลาได้เฉพาะรายการที่กำลังยืมและยังไม่เกินกำหนดคืนเท่านั้น", 409);
      }
      if (!record.dueDate) {
        throw new AppError("ไม่พบวันครบกำหนดเดิมของรายการนี้ จึงไม่สามารถต่อเวลาได้", 409);
      }
      if (record.dueDate < cutoff) {
        throw new AppError(
          "รายการนี้เกินกำหนดคืนแล้ว ไม่สามารถต่อเวลาได้ กรุณานำหนังสือมาคืนที่ห้องสมุดโดยเร็วที่สุด",
          409,
        );
      }
      if (record.renewCount >= MAX_RENEW_COUNT) {
        throw new AppError("รายการนี้ต่อเวลาครบสิทธิ์แล้ว (ต่อได้สูงสุด 1 ครั้งต่อรายการ)", 409);
      }

      const newDueDate = addDays(record.dueDate, renewDays);

      // อัปเดตแบบมีเงื่อนไขกันการต่อเวลาซ้ำพร้อมกัน (status ต้องเป็น borrowed และยังไม่เคยต่อ)
      const updated = await tx.borrowRecord.updateMany({
        where: {
          id: record.id,
          userId: auth.session.userId,
          status: "borrowed",
          renewCount: 0,
        },
        data: {
          dueDate: newDueDate,
          renewCount: { increment: 1 },
          renewedAt: now,
        },
      });
      if (updated.count === 0) {
        throw new AppError("ไม่สามารถต่อเวลาได้ เนื่องจากสถานะรายการเปลี่ยนแปลง กรุณารีเฟรชหน้าแล้วลองใหม่อีกครั้ง", 409);
      }

      return {
        recordId: record.id,
        bookTitle: record.book.title,
        renewDays,
        newDueDate,
        renewedAt: now,
        dueDateLabel: formatThaiDate(newDueDate, "long"),
      };
    });

    return NextResponse.json({
      ok: true,
      message: `ต่อเวลาการยืม “${result.bookTitle}” เพิ่ม ${result.renewDays} วัน สำเร็จ · วันครบกำหนดใหม่ ${result.dueDateLabel}`,
      record: {
        id: result.recordId,
        dueDate: result.newDueDate.toISOString(),
        dueDateLabel: result.dueDateLabel,
        renewCount: MAX_RENEW_COUNT,
        renewedAt: result.renewedAt.toISOString(),
        renewedDays: result.renewDays,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
