import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { getLibrarySettings } from "@/lib/settings";
import { recordAuditLog } from "@/lib/audit";

const settingsSchema = z.object({
  maxBorrowBooks: z.number().int().min(1).max(20),
  borrowDays: z.number().int().min(1).max(365),
  finePerDay: z.number().int().min(0).max(1000),
  blockOnUnpaidFine: z.boolean(),
  blockOnOverdue: z.boolean(),
});

export async function GET() {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const settings = await getLibrarySettings();
  return NextResponse.json({ ok: true, settings });
}

export async function PATCH(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ข้อมูลตั้งค่าไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง" }, { status: 400 });
  }
  const settings = await prisma.librarySetting.upsert({
    where: { id: 1 },
    create: { id: 1, ...parsed.data },
    update: parsed.data,
  });
  await recordAuditLog({
    actorId: auth.session.userId,
    actorName: auth.user.fullName,
    action: "SETTINGS_UPDATE",
    targetType: "library_settings",
    targetId: "1",
    summary: "ปรับปรุงกติกาการยืม คืน และค่าปรับ",
  });
  return NextResponse.json({ ok: true, settings });
}
