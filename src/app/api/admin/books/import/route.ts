import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { parseCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const bookSchema = z.object({
  bookCode: z.string().trim().min(1).max(30),
  title: z.string().trim().min(1).max(300),
  author: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  shelfLocation: z.string().trim().min(1).max(100),
  totalQty: z.number().int().min(0).max(10000),
  description: z.string().trim().max(2000).optional().default(""),
});

export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  if (!body || typeof (body as { csv?: unknown }).csv !== "string") {
    return NextResponse.json({ error: "กรุณาอัปโหลดไฟล์ CSV" }, { status: 400 });
  }
  const dryRun = Boolean((body as { dryRun?: unknown }).dryRun);
  const rows = parseCsv((body as { csv: string }).csv);
  if (rows.length < 2) return NextResponse.json({ error: "ไม่พบข้อมูลในไฟล์ CSV" }, { status: 400 });
  const headers = rows[0].map((value) => value.trim().toLowerCase());
  const index = (name: string) => headers.indexOf(name);
  const required = ["book_code", "title", "author", "category", "shelf_location", "total_qty"];
  if (required.some((name) => index(name) < 0)) {
    return NextResponse.json({ error: `หัวคอลัมน์ไม่ครบ ต้องมี ${required.join(", ")}` }, { status: 400 });
  }
  const seen = new Set<string>();
  const existing = await prisma.book.findMany({
    where: { bookCode: { in: rows.slice(1).map((row) => (row[index("book_code")] ?? "").trim()).filter(Boolean) } },
    select: { bookCode: true },
  });
  const existingCodes = new Set(existing.map((item) => item.bookCode));
  const preview: { row: number; bookCode: string; title: string; status: "ready" | "duplicate" | "invalid"; reason?: string }[] = [];
  const valid: z.infer<typeof bookSchema>[] = [];
  rows.slice(1).forEach((row, offset) => {
    const bookCode = (row[index("book_code")] ?? "").trim();
    const parsed = bookSchema.safeParse({
      bookCode,
      title: (row[index("title")] ?? "").trim(),
      author: (row[index("author")] ?? "").trim(),
      category: (row[index("category")] ?? "").trim(),
      shelfLocation: (row[index("shelf_location")] ?? "").trim(),
      totalQty: Number(row[index("total_qty")] ?? ""),
      description: (row[index("description")] ?? "").trim(),
    });
    if (!parsed.success) {
      preview.push({ row: offset + 2, bookCode, title: (row[index("title")] ?? "").trim(), status: "invalid", reason: "ข้อมูลไม่ครบหรือสต็อกไม่ถูกต้อง" });
      return;
    }
    if (seen.has(parsed.data.bookCode) || existingCodes.has(parsed.data.bookCode)) {
      preview.push({ row: offset + 2, bookCode: parsed.data.bookCode, title: parsed.data.title, status: "duplicate", reason: "รหัสหนังสือซ้ำจะถูกข้าม" });
      return;
    }
    seen.add(parsed.data.bookCode);
    valid.push(parsed.data);
    preview.push({ row: offset + 2, bookCode: parsed.data.bookCode, title: parsed.data.title, status: "ready" });
  });
  let imported = 0;
  if (!dryRun && valid.length > 0) {
    await prisma.$transaction(valid.map((item) => prisma.book.create({
      data: {
        bookCode: item.bookCode,
        title: item.title,
        author: item.author,
        category: item.category,
        shelfLocation: item.shelfLocation,
        totalQty: item.totalQty,
        availableQty: item.totalQty,
        description: item.description || "ไม่มีรายละเอียด",
      },
    })));
    imported = valid.length;
    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      action: "BOOK_IMPORT",
      targetType: "book",
      summary: `นำเข้าหนังสือจาก CSV จำนวน ${imported} รายการ`,
    });
  }
  return NextResponse.json({ ok: true, preview, imported, ready: valid.length, dryRun });
}
