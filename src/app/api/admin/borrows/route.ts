import { NextResponse } from "next/server";
import {
  AppError,
  errorResponse,
  handleRouteError,
  readJsonBody,
  validationErrorResponse,
} from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { FINE_PER_DAY, LIMIT_STATUSES, LOAN_PERIOD_DAYS, MAX_ACTIVE_BORROWS, ROLES } from "@/lib/constants";
import { addDays, formatThaiDate } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { walkInBorrowSchema } from "@/lib/validation";
import { getLibrarySettings } from "@/lib/settings";
import { recordAuditLog } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/borrows — รายการยืม–คืนทั้งหมดพร้อมข้อมูลที่ปลอดภัย (Admin Only) */
export async function GET() {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    await syncOverdueRecords();
    const records = await prisma.borrowRecord.findMany({
      include: {
        user: { select: { id: true, fullName: true, studentId: true, department: true, level: true } },
        book: { select: { id: true, bookCode: true, title: true, author: true, category: true, coverUrl: true } },
        approver: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const safeRecords = records.map((record) => ({
      id: record.id,
      status: record.status,
      borrowDate: record.borrowDate,
      dueDate: record.dueDate,
      returnedAt: record.returnedAt,
      fineAmount: record.fineAmount,
      note: record.note,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      student: {
        id: record.user.id,
        fullName: record.user.fullName,
        studentId: record.user.studentId,
        department: record.user.department,
        level: record.user.level,
      },
      book: record.book,
      approverName: record.approver?.fullName ?? null,
    }));

    return NextResponse.json({ ok: true, records: safeRecords });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST /api/admin/borrows — บันทึกการยืมใหม่หน้าเคาน์เตอร์ (Admin Only)
 * อนุมัติทันที: ตัดสต็อก 1 เล่ม, กำหนดคืนภายใน 7 วัน, ตรวจโควตาและรายการซ้ำใน Transaction เดียวกัน
 */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const parsed = walkInBorrowSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const { studentId, bookId, note } = parsed.data;

  try {
    await syncOverdueRecords();
    const settings = await getLibrarySettings();
    const now = new Date();
    const dueDate = addDays(now, settings.borrowDays);

    const created = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findUnique({ where: { studentId } });
      if (!student || student.role !== ROLES.STUDENT) {
        throw new AppError("ไม่พบนักศึกษาตามรหัสนักศึกษาที่ระบุ กรุณาตรวจสอบอีกครั้ง", 404);
      }
      if (!student.isActive) {
        throw new AppError("บัญชีนักศึกษารายนี้ถูกระงับการใช้งาน ไม่สามารถบันทึกการยืมได้", 409);
      }

      const book = await tx.book.findUnique({ where: { id: bookId } });
      if (!book) throw new AppError("ไม่พบหนังสือที่เลือก อาจถูกลบออกจากคลังแล้ว", 404);
      if (book.availableQty <= 0) throw new AppError("หนังสือเล่มนี้ถูกยืมหมดแล้ว กรุณาเลือกเล่มอื่น", 409);

      const duplicate = await tx.borrowRecord.findFirst({
        where: { userId: student.id, bookId: book.id, status: { in: [...LIMIT_STATUSES] } },
        select: { id: true, status: true },
      });
      if (duplicate) {
        throw new AppError(
          duplicate.status === "pending"
            ? "นักศึกษารายนี้มีคำขอยืมหนังสือเล่มนี้รออนุมัติอยู่แล้ว"
            : "นักศึกษารายนี้กำลังยืมหนังสือเล่มนี้อยู่",
          409,
        );
      }

      const inUse = await tx.borrowRecord.count({
        where: { userId: student.id, status: { in: [...LIMIT_STATUSES] } },
      });
      if (inUse >= settings.maxBorrowBooks) {
        throw new AppError(
          `นักศึกษารายนี้มีรายการยืม/คำขอค้างอยู่ ${inUse} รายการ ครบโควตาสูงสุด ${settings.maxBorrowBooks} เล่มแล้ว`,
          409,
        );
      }
      if (settings.blockOnOverdue) {
        const overdueCount = await tx.borrowRecord.count({ where: { userId: student.id, status: "overdue" } });
        if (overdueCount > 0) throw new AppError("นักศึกษามีหนังสือเกินกำหนดคืน จึงไม่สามารถบันทึกยืมเพิ่มได้", 409);
      }
      if (settings.blockOnUnpaidFine) {
        const unpaidCount = await tx.borrowRecord.count({
          where: { userId: student.id, fineStatus: "unpaid", fineAmount: { gt: 0 } },
        });
        if (unpaidCount > 0) throw new AppError("นักศึกษามีค่าปรับค้างชำระ จึงไม่สามารถบันทึกยืมเพิ่มได้", 409);
      }

      const decremented = await tx.book.updateMany({
        where: { id: book.id, availableQty: { gt: 0 } },
        data: { availableQty: { decrement: 1 } },
      });
      if (decremented.count === 0) {
        throw new AppError("หนังสือเล่มนี้ถูกยืมหมดแล้ว กรุณาเลือกเล่มอื่น", 409);
      }

      return tx.borrowRecord.create({
        data: {
          userId: student.id,
          bookId: book.id,
          status: "borrowed",
          borrowDate: now,
          dueDate,
          approvedBy: auth.session.userId,
          note: note?.trim() || "บันทึกการยืมหน้าเคาน์เตอร์โดยผู้ดูแลระบบ",
        },
        select: { id: true, book: { select: { title: true } }, user: { select: { fullName: true } } },
      });
    });
    await recordAuditLog({
      actorId: auth.session.userId,
      actorName: auth.user.fullName,
      action: "BORROW_APPROVE",
      targetType: "borrow_record",
      targetId: created.id,
      summary: `บันทึกยืมหน้าร้าน ${created.book.title} ให้ ${created.user.fullName}`,
    });

    return NextResponse.json(
      {
        ok: true,
        message: `บันทึกการยืม “${created.book.title}” ให้ ${created.user.fullName} แล้ว กำหนดคืนวันที่ ${formatThaiDate(dueDate, "long")} (ตัดสต็อก 1 เล่ม · ค่าปรับวันละ ${FINE_PER_DAY} บาทหากเกินกำหนด)`,
        recordId: created.id,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
