import { NextResponse } from "next/server";
import {
  AppError,
  errorResponse,
  handleRouteError,
  isUniqueConstraintError,
  readJsonBody,
  validationErrorResponse,
} from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { bookSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function parseBookId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** PATCH /api/admin/books/[id] — แก้ไขข้อมูลหนังสือ (ปรับจำนวนเล่มคงเหลืออัตโนมัติจากจำนวนที่ถูกยืมอยู่) */
export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const bookId = parseBookId(rawId);
  if (!bookId) return errorResponse("ไม่พบหนังสือที่ต้องการแก้ไข", 404);

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const parsed = bookSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const data = parsed.data;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.book.findUnique({ where: { id: bookId } });
      if (!existing) throw new AppError("ไม่พบหนังสือที่ต้องการแก้ไข", 404);

      const duplicate = await tx.book.findFirst({
        where: { bookCode: data.bookCode, id: { not: bookId } },
        select: { id: true },
      });
      if (duplicate) throw new AppError(`รหัสหนังสือ ${data.bookCode} ถูกใช้กับหนังสือเล่มอื่นแล้ว`, 409);

      // จำนวนเล่มที่ถูกยืมอยู่ออกไป = total_qty เดิม - available_qty เดิม
      const borrowedOut = Math.max(0, existing.totalQty - existing.availableQty);
      if (data.totalQty < borrowedOut) {
        throw new AppError(
          `ไม่สามารถลดจำนวนเล่มเหลือ ${data.totalQty} เล่มได้ เนื่องจากมีหนังสือถูกยืมอยู่ออกไปแล้ว ${borrowedOut} เล่ม`,
          409,
        );
      }

      return tx.book.update({
        where: { id: bookId },
        data: {
          bookCode: data.bookCode,
          title: data.title,
          author: data.author,
          category: data.category,
          description: data.description,
          shelfLocation: data.shelfLocation,
          publisher: data.publisher ?? null,
          publishedYear: data.publishedYear ?? null,
          pages: data.pages ?? null,
          coverUrl: data.coverUrl ?? null,
          totalQty: data.totalQty,
          availableQty: data.totalQty - borrowedOut,
        },
      });
    });

    return NextResponse.json({
      ok: true,
      message: `บันทึกการแก้ไขหนังสือ “${updated.title}” สำเร็จ`,
      book: updated,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) return errorResponse("รหัสหนังสือนี้มีอยู่ในระบบแล้ว", 409);
    return handleRouteError(error);
  }
}

/** DELETE /api/admin/books/[id] — ลบหนังสือ (ลบได้เฉพาะเล่มที่ยังไม่มีประวัติการยืม–คืน) */
export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const { id: rawId } = await context.params;
  const bookId = parseBookId(rawId);
  if (!bookId) return errorResponse("ไม่พบหนังสือที่ต้องการลบ", 404);

  try {
    const deletedTitle = await prisma.$transaction(async (tx) => {
      const existing = await tx.book.findUnique({ where: { id: bookId }, select: { id: true, title: true } });
      if (!existing) throw new AppError("ไม่พบหนังสือที่ต้องการลบ", 404);

      const historyCount = await tx.borrowRecord.count({ where: { bookId } });
      if (historyCount > 0) {
        throw new AppError(
          `ไม่สามารถลบเรื่อง “${existing.title}” ได้ เนื่องจากมีประวัติการยืม–คืนในระบบแล้ว ${historyCount} รายการ`,
          409,
        );
      }

      await tx.book.delete({ where: { id: bookId } });
      return existing.title;
    });

    return NextResponse.json({ ok: true, message: `ลบหนังสือ “${deletedTitle}” ออกจากคลังเรียบร้อยแล้ว` });
  } catch (error) {
    return handleRouteError(error);
  }
}
