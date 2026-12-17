import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { recordAuditLog } from "@/lib/audit";

const createSchema = z.object({
  username: z.string().trim().min(3).max(50),
  password: z.string().min(8).max(100),
  fullName: z.string().trim().min(2).max(100),
});
const toggleSchema = z.object({
  id: z.number().int().positive(),
  isActive: z.boolean(),
});

export async function GET() {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const staff = await prisma.user.findMany({
    where: { role: "admin" },
    select: { id: true, username: true, fullName: true, isActive: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ ok: true, staff });
}

export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "ข้อมูลบัญชีเจ้าหน้าที่ไม่ถูกต้อง" }, { status: 400 });
  const duplicate = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (duplicate) return NextResponse.json({ error: "Username นี้ถูกใช้งานแล้ว" }, { status: 409 });
  const staff = await prisma.user.create({
    data: {
      role: "admin",
      username: parsed.data.username,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      fullName: parsed.data.fullName,
      isActive: true,
    },
  });
  await recordAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.fullName,
    action: "ADMIN_CREATE",
    targetType: "admin",
    targetId: staff.id,
    summary: `เพิ่มบัญชีเจ้าหน้าที่ ${staff.fullName} (${staff.username})`,
  });
  return NextResponse.json({ ok: true, staff: { id: staff.id, username: staff.username, fullName: staff.fullName, isActive: true } }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  if (parsed.data.id === auth.user.id && !parsed.data.isActive) {
    return NextResponse.json({ error: "ไม่สามารถปิดบัญชีของตนเอง" }, { status: 409 });
  }
  const activeCount = await prisma.user.count({ where: { role: "admin", isActive: true } });
  if (!parsed.data.isActive && activeCount <= 1) {
    return NextResponse.json({ error: "ไม่สามารถปิดผู้ดูแลระบบบัญชีสุดท้าย" }, { status: 409 });
  }
  const staff = await prisma.user.update({
    where: { id: parsed.data.id, role: "admin" },
    data: { isActive: parsed.data.isActive },
  });
  await recordAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.fullName,
    action: "ADMIN_CREATE",
    targetType: "admin",
    targetId: staff.id,
    summary: `${parsed.data.isActive ? "เปิด" : "ปิด"}ใช้งานบัญชี ${staff.fullName}`,
  });
  return NextResponse.json({ ok: true, staff: { id: staff.id, isActive: staff.isActive } });
}
