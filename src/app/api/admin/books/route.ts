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

/** GET /api/admin/books — รายการหนังสือทั้งหมด (Admin Only) */
export async function GET() {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    const books = await prisma.book.findMany({ orderBy: { bookCode: "asc" } });
    return NextResponse.json({ ok: true, books });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/admin/books — เพิ่มหนังสือใหม่ (Admin Only) */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);

  const parsed = bookSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const data = parsed.data;

  try {
    const duplicate = await prisma.book.findUnique({ where: { bookCode: data.bookCode }, select: { id: true } });
    if (duplicate) throw new AppError(`รหัสหนังสือ ${data.bookCode} มีอยู่ในระบบแล้ว`, 409);

    const created = await prisma.book.create({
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
        availableQty: data.totalQty,
      },
    });

    return NextResponse.json(
      { ok: true, message: `เพิ่มหนังสือ “${created.title}” สำเร็จ`, book: created },
      { status: 201 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) return errorResponse("รหัสหนังสือนี้มีอยู่ในระบบแล้ว", 409);
    return handleRouteError(error);
  }
}
