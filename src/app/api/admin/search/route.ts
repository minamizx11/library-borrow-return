import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { LIMIT_STATUSES, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/search?q=... — ค้นหาด่วนสำหรับแถบหัวแดชบอร์ด (Admin Only)
 * ค้นจากรหัสนักศึกษา / ชื่อนักศึกษา / ชื่อหนังสือ / รหัสหนังสือ
 * ไม่ส่งเลขบัตรประชาชนหรือข้อมูลอ่อนไหวกลับไป
 */
export async function GET(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
    if (!q) {
      return NextResponse.json({ ok: true, students: [], books: [] });
    }

    const [studentsRaw, booksRaw] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: ROLES.STUDENT,
          OR: [
            { studentId: { contains: q } },
            { fullName: { contains: q } },
            { department: { contains: q } },
          ],
        },
        select: { id: true, studentId: true, fullName: true, department: true, level: true, isActive: true },
        orderBy: { studentId: "asc" },
        take: 5,
      }),
      prisma.book.findMany({
        where: {
          OR: [{ bookCode: { contains: q } }, { title: { contains: q } }, { author: { contains: q } }],
        },
        select: {
          id: true,
          bookCode: true,
          title: true,
          author: true,
          category: true,
          coverUrl: true,
          totalQty: true,
          availableQty: true,
        },
        orderBy: { bookCode: "asc" },
        take: 5,
      }),
    ]);

    const activeGroups =
      studentsRaw.length > 0
        ? await prisma.borrowRecord.groupBy({
            by: ["userId"],
            where: { userId: { in: studentsRaw.map((s) => s.id) }, status: { in: [...LIMIT_STATUSES] } },
            _count: { _all: true },
          })
        : [];
    const activeMap = new Map(activeGroups.map((group) => [group.userId, group._count._all]));

    return NextResponse.json({
      ok: true,
      students: studentsRaw.map((student) => ({
        ...student,
        activeCount: activeMap.get(student.id) ?? 0,
      })),
      books: booksRaw,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
