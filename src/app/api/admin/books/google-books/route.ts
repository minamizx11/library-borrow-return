import { NextResponse } from "next/server";
import { z } from "zod";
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
import {
  searchGoogleBooks,
  SHELF_BY_CATEGORY,
} from "@/lib/google-books";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const importSchema = z.object({
  bookCode: z.string().trim().min(2).max(40).optional(),
  isbn: z.string().trim().max(40).nullable().optional(),
  title: z.string().trim().min(1, "กรุณาระบุชื่อหนังสือ").max(255),
  author: z.string().trim().min(1).max(255).default("ไม่ระบุผู้แต่ง"),
  category: z.string().trim().min(1).max(100).default("ความรู้ทั่วไป"),
  publisher: z.string().trim().max(255).nullable().optional(),
  publishedYear: z.number().int().min(2400).max(2700).nullable().optional(),
  pages: z.number().int().min(1).max(10000).nullable().optional(),
  coverUrl: z.string().trim().url().nullable().optional(),
  description: z.string().trim().min(1).max(4000).default("นำเข้าจาก Google Books API"),
  shelfLocation: z.string().trim().max(150).optional(),
  totalQty: z.number().int().min(1).max(99).default(3),
});

/**
 * GET /api/admin/books/google-books?q=คำค้นหา&category=หมวดหมู่&limit=12
 * ค้นหาหนังสือจาก Google Books API แบบเรียลไทม์ (Admin Only)
 */
export async function GET(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") ?? "").trim();
    const category = (searchParams.get("category") ?? "").trim() || undefined;
    const rawLimit = Number(searchParams.get("limit") ?? "12");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 30) : 12;

    if (!query) {
      return errorResponse("กรุณาระบุคำค้นหา เช่น ชื่อหนังสือ วิชา หรือเลข ISBN (พารามิเตอร์ q)", 400);
    }

    const items = await searchGoogleBooks({
      query,
      category,
      maxResults: limit,
      langRestrict: "th",
    });

    return NextResponse.json({
      ok: true,
      query,
      count: items.length,
      items,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST /api/admin/books/google-books
 * นำเข้าหนังสือที่เลือกจาก Google Books เข้าสู่ตาราง books ใน SQLite (Admin Only)
 */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return errorResponse("รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const data = parsed.data;

  try {
    const existingByTitle = await prisma.book.findFirst({
      where: { title: data.title },
      select: { id: true, bookCode: true },
    });
    if (existingByTitle) {
      throw new AppError(
        `มีหนังสือชื่อ “${data.title}” อยู่ในระบบแล้ว (${existingByTitle.bookCode})`,
        409
      );
    }

    const bookCode =
      data.bookCode ||
      (data.isbn ? `GB-${data.isbn.slice(-6)}` : `GB-${Date.now().toString().slice(-6)}`);

    const shelfLocation =
      data.shelfLocation ||
      SHELF_BY_CATEGORY[data.category] ||
      "ทั่วไป / ชั้นนำเข้า API";

    const created = await prisma.book.create({
      data: {
        bookCode,
        title: data.title,
        author: data.author,
        category: data.category,
        publisher: data.publisher ?? null,
        publishedYear: data.publishedYear ?? null,
        pages: data.pages ?? null,
        coverUrl: data.coverUrl ?? null,
        description: data.description,
        shelfLocation,
        totalQty: data.totalQty,
        availableQty: data.totalQty,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `นำเข้าหนังสือ “${created.title}” จาก Google Books สำเร็จ`,
        book: created,
      },
      { status: 201 }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorResponse("รหัสหนังสือนี้มีอยู่ในระบบแล้ว กรุณาระบุ bookCode ใหม่", 409);
    }
    return handleRouteError(error);
  }
}
