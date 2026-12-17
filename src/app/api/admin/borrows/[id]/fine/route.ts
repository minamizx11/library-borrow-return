import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { recordAuditLog } from "@/lib/audit";

const fineSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("paid"), fineNote: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("waived"), fineNote: z.string().trim().min(3).max(500) }),
]);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const recordId = Number(id);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return NextResponse.json({ error: "ไม่พบรายการยืม–คืน" }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const parsed = fineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "ข้อมูลค่าปรับไม่ถูกต้อง" }, { status: 400 });
  }
  const record = await prisma.borrowRecord.findUnique({
    where: { id: recordId },
    include: { user: true, book: true },
  });
  if (!record || record.fineAmount <= 0) {
    return NextResponse.json({ error: "รายการนี้ไม่มีค่าปรับให้ดำเนินการ" }, { status: 409 });
  }

  if (parsed.data.action === "paid") {
    const today = new Date();
    const datePart = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("");
    const count = await prisma.borrowRecord.count({
      where: { receiptNo: { startsWith: `RCP-${datePart}-` } },
    });
    const receiptNo = `RCP-${datePart}-${String(count + 1).padStart(4, "0")}`;
    await prisma.borrowRecord.update({
      where: { id: recordId },
      data: {
        fineStatus: "paid",
        finePaidAt: today,
        fineHandledBy: auth.user.id,
        fineNote: parsed.data.fineNote?.trim() || null,
        receiptNo,
      },
    });
    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      action: "FINE_PAID",
      targetType: "borrow_record",
      targetId: recordId,
      summary: `รับชำระค่าปรับ ${record.fineAmount} บาท จาก ${record.user.fullName} ใบเสร็จ ${receiptNo}`,
    });
    return NextResponse.json({ ok: true, receiptNo, message: "บันทึกการรับชำระค่าปรับเรียบร้อยแล้ว" });
  }

  await prisma.borrowRecord.update({
    where: { id: recordId },
    data: {
      fineStatus: "waived",
      fineHandledBy: auth.user.id,
      fineNote: parsed.data.fineNote.trim(),
    },
  });
  await recordAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.fullName,
    action: "FINE_WAIVED",
    targetType: "borrow_record",
    targetId: recordId,
    summary: `ยกเว้นค่าปรับ ${record.fineAmount} บาท ของ ${record.user.fullName} เหตุผล ${parsed.data.fineNote.trim()}`,
  });
  return NextResponse.json({ ok: true, message: "ยกเว้นค่าปรับเรียบร้อยแล้ว" });
}
