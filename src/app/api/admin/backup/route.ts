import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  try {
    const file = await readFile(path.join(process.cwd(), "prisma", "dev.db"));
    const now = new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
      "-",
      String(now.getHours()).padStart(2, "0"),
      String(now.getMinutes()).padStart(2, "0"),
    ].join("");
    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      action: "SETTINGS_UPDATE",
      targetType: "backup",
      summary: "ดาวน์โหลดไฟล์สำรองฐานข้อมูล",
    });
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="kantang-library-backup-${stamp}.db"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "ไม่พบไฟล์ฐานข้อมูลสำหรับสำรอง" }, { status: 404 });
  }
}
