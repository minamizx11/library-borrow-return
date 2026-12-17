import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { recordAuditLog } from "@/lib/audit";

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร" }, { status: 400 });
  }
  if (!auth.user.passwordHash || !(await bcrypt.compare(parsed.data.currentPassword, auth.user.passwordHash))) {
    return NextResponse.json({ error: "รหัสผ่านเดิมไม่ถูกต้อง" }, { status: 400 });
  }
  await prisma.user.update({
    where: { id: auth.user.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.newPassword, 12) },
  });
  await recordAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.fullName,
    action: "PASSWORD_CHANGE",
    targetType: "admin",
    targetId: auth.user.id,
    summary: "เปลี่ยนรหัสผ่านบัญชีผู้ดูแลระบบ",
  });
  return NextResponse.json({ ok: true, message: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว" });
}
