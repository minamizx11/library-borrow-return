import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, readJsonBody } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/student/favorites — ดึงรายการหนังสือที่นักศึกษาบันทึกไว้
 */
export async function GET() {
  const auth = await requireApiRole(ROLES.STUDENT);
  if ("response" in auth) return auth.response;

  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        book: {
          select: {
            id: true,
            bookCode: true,
            title: true,
            author: true,
            category: true,
            shelfLocation: true,
            coverUrl: true,
            totalQty: true,
            availableQty: true,
          },
        },
      },
    });

    return NextResponse.json({
      favorites: favorites.map((fav) => ({
        id: fav.id,
        bookId: fav.bookId,
        createdAt: fav.createdAt,
        book: fav.book,
      })),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST /api/student/favorites — toggle บันทึก / ยกเลิกบันทึกหนังสือ
 * body: { bookId: number }
 * response: { saved: boolean }
 */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.STUDENT);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const rawBookId = (body as { bookId?: unknown }).bookId;
  const bookId = typeof rawBookId === "number" ? rawBookId : Number(rawBookId);
  if (!Number.isInteger(bookId) || bookId <= 0) {
    return errorResponse("รหัสหนังสือไม่ถูกต้อง", 400);
  }

  try {
    const book = await prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true },
    });
    if (!book) {
      return errorResponse("ไม่พบหนังสือเล่มนี้ในระบบ", 404);
    }

    const existing = await prisma.favorite.findUnique({
      where: {
        userId_bookId: {
          userId: auth.user.id,
          bookId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ saved: false });
    }

    await prisma.favorite.create({
      data: {
        userId: auth.user.id,
        bookId,
      },
    });
    return NextResponse.json({ saved: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
