import { FINE_PER_DAY, LOAN_PERIOD_DAYS, MAX_ACTIVE_BORROWS } from "./constants";
import { addDays, calendarDaysBetween, formatThaiDate } from "./date";
import { AppError } from "./errors";
import { prisma } from "./prisma";
import { getLibrarySettings } from "./settings";
import { recordAuditLog } from "./audit";

export type BorrowAction = "approve" | "reject" | "return";

export type BorrowActionOutcome = {
  status: "borrowed" | "rejected" | "returned";
  fineAmount: number;
  daysLate?: number;
  message: string;
};

/**
 * ดำเนินการกับคำขอ/รายการยืม–คืนใน Transaction เดียว
 * - approve : pending -> borrowed, ตัดสต็อก 1 เล่ม, กำหนดคืน +7 วัน
 * - reject  : pending -> rejected, ไม่ตัดสต็อก
 * - return  : borrowed/overdue -> returned, คืนสต็อก 1 เล่ม, ค่าปรับ 5 บาท/วันที่เกินกำหนด
 */
export async function performBorrowAction(options: {
  recordId: number;
  action: BorrowAction;
  note?: string;
  adminId: number;
}): Promise<BorrowActionOutcome> {
  const { recordId, action, note, adminId } = options;

  return prisma.$transaction(async (tx) => {
    const settings = await getLibrarySettings();
    const record = await tx.borrowRecord.findUnique({
      where: { id: recordId },
      include: {
        book: { select: { id: true, title: true } },
        user: { select: { id: true, fullName: true, studentId: true } },
      },
    });
    if (!record) throw new AppError("ไม่พบรายการยืม–คืนที่ต้องการดำเนินการ", 404);

    const now = new Date();

    /* ------------------------------- อนุมัติคำขอ ------------------------------- */
    if (action === "approve") {
      if (record.status !== "pending") {
        throw new AppError("คำขอนี้ถูกดำเนินการไปแล้ว ไม่สามารถอนุมัติซ้ำได้", 409);
      }

      const activeCount = await tx.borrowRecord.count({
        where: { userId: record.userId, status: { in: ["borrowed", "overdue"] } },
      });
      if (activeCount >= settings.maxBorrowBooks) {
        throw new AppError(
          `${record.user.fullName} กำลังยืมหนังสืออยู่ ${activeCount} เล่ม ซึ่งครบโควตา ${settings.maxBorrowBooks} เล่มแล้ว ไม่สามารถอนุมัติเพิ่มได้จนกว่าจะคืนหนังสือ`,
          409,
        );
      }
      if (settings.blockOnOverdue) {
        const overdueCount = await tx.borrowRecord.count({ where: { userId: record.userId, status: "overdue" } });
        if (overdueCount > 0) throw new AppError("นักศึกษามีหนังสือเกินกำหนดคืน จึงไม่สามารถอนุมัติยืมเพิ่มได้", 409);
      }
      if (settings.blockOnUnpaidFine) {
        const unpaidCount = await tx.borrowRecord.count({
          where: { userId: record.userId, fineStatus: "unpaid", fineAmount: { gt: 0 } },
        });
        if (unpaidCount > 0) throw new AppError("นักศึกษามีค่าปรับค้างชำระ จึงไม่สามารถอนุมัติยืมเพิ่มได้", 409);
      }

      const decremented = await tx.book.updateMany({
        where: { id: record.bookId, availableQty: { gt: 0 } },
        data: { availableQty: { decrement: 1 } },
      });
      if (decremented.count === 0) {
        throw new AppError(
          `หนังสือ “${record.book.title}” ไม่มีเล่มว่างเหลืออยู่ ไม่สามารถอนุมัติได้ กรุณากดปฏิเสธคำขอ`,
          409,
        );
      }

      const dueDate = addDays(now, settings.borrowDays);
      await tx.borrowRecord.update({
        where: { id: record.id },
        data: {
          status: "borrowed",
          borrowDate: now,
          dueDate,
          approvedBy: adminId,
        },
      });
      await recordAuditLog({
        actorId: adminId,
        actorName: "ผู้ดูแลระบบ",
        action: "BORROW_APPROVE",
        targetType: "borrow_record",
        targetId: record.id,
        summary: `อนุมัติคำขอยืม ${record.book.title} สำหรับ ${record.user.fullName}`,
      });

      return {
        status: "borrowed" as const,
        fineAmount: 0,
        message: `อนุมัติคำขอยืม “${record.book.title}” ให้ ${record.user.fullName} แล้ว กำหนดคืนวันที่ ${formatThaiDate(dueDate, "long")} (ตัดสต็อกแล้ว 1 เล่ม)`,
      };
    }

    /* ------------------------------- ปฏิเสธคำขอ ------------------------------- */
    if (action === "reject") {
      if (record.status !== "pending") {
        throw new AppError("คำขอนี้ถูกดำเนินการไปแล้ว ไม่สามารถปฏิเสธซ้ำได้", 409);
      }

      await tx.borrowRecord.update({
        where: { id: record.id },
        data: {
          status: "rejected",
          approvedBy: adminId,
          note: note?.trim() || "ผู้ดูแลระบบไม่อนุมัติคำขอ",
        },
      });
      await recordAuditLog({
        actorId: adminId,
        actorName: "ผู้ดูแลระบบ",
        action: "BORROW_REJECT",
        targetType: "borrow_record",
        targetId: record.id,
        summary: `ปฏิเสธคำขอยืม ${record.book.title} สำหรับ ${record.user.fullName}`,
      });

      return {
        status: "rejected" as const,
        fineAmount: 0,
        message: `ปฏิเสธคำขอยืม “${record.book.title}” ของ ${record.user.fullName} แล้ว`,
      };
    }

    /* ------------------------------- รับคืนหนังสือ ------------------------------ */
    if (record.status !== "borrowed" && record.status !== "overdue") {
      throw new AppError("รับคืนได้เฉพาะรายการที่กำลังยืมหรือเกินกำหนดเท่านั้น", 409);
    }

    const daysLate = record.dueDate ? Math.max(0, calendarDaysBetween(now, record.dueDate)) : 0;
    const fineAmount = daysLate * settings.finePerDay;

    await tx.borrowRecord.update({
      where: { id: record.id },
      data: {
        status: "returned",
        returnedAt: now,
        fineAmount,
        fineStatus: fineAmount > 0 ? "unpaid" : "none",
        approvedBy: record.approvedBy ?? adminId,
      },
    });

    await tx.book.update({
      where: { id: record.bookId },
      data: { availableQty: { increment: 1 } },
    });
    await recordAuditLog({
      actorId: adminId,
      actorName: "ผู้ดูแลระบบ",
      action: "BORROW_RETURN",
      targetType: "borrow_record",
      targetId: record.id,
      summary: `รับคืน ${record.book.title} จาก ${record.user.fullName}${fineAmount > 0 ? ` ค่าปรับ ${fineAmount} บาท` : ""}`,
    });

    const fineDetail = fineAmount > 0 ? `เกินกำหนด ${daysLate} วัน ค่าปรับ ${fineAmount} บาท` : "คืนตรงกำหนด ไม่มีค่าปรับ";
    return {
      status: "returned" as const,
      fineAmount,
      daysLate,
      message: `รับคืน “${record.book.title}” จาก ${record.user.fullName} แล้ว (${fineDetail}) และคืนสต็อกแล้ว 1 เล่ม`,
    };
  });
}
