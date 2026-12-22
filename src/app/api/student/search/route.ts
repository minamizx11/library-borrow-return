import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/student/search?q=... — ค้นหาหนังสือแบบเรียลไทม์สำหรับแถบหัวฝั่งนักศึกษา
 * เฉพาะผู้ใช้ที่เข้าสู่ระบบแล้ว | ค้นจากชื่อหนังสือ ผู้แต่ง รหัสหนังสือ และหมวดหมู่
 * จำกัดผลลัพธ์สูงสุด 8 รายการ
 */
export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("response" in auth) return auth.response;

  try {
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
    if (!q) {
      return NextResponse.json({ ok: true, books: [] });
    }

    const books = await prisma.book.findMany({
      where: {
        OR: [
          { title: { contains: q } },
          { author: { contains: q } },
          { bookCode: { contains: q } },
          { category: { contains: q } },
        ],
      },
      select: {
        id: true,
        bookCode: true,
        title: true,
        author: true,
        category: true,
        coverUrl: true,
        availableQty: true,
        totalQty: true,
      },
      orderBy: { bookCode: "asc" },
      take: 8,
    });

    return NextResponse.json({ ok: true, books });
  } catch (error) {
    return handleRouteError(error);
  }
}
