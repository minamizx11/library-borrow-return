import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";

export async function GET(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const action = url.searchParams.get("action")?.trim() ?? "";
  const q = url.searchParams.get("q")?.trim() ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const pageSize = 30;
  const where = {
    ...(action ? { action } : {}),
    ...(q ? { OR: [{ summary: { contains: q } }, { actorName: { contains: q } }, { targetId: { contains: q } }] } : {}),
  };
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.auditLog.count({ where }),
  ]);
  return NextResponse.json({ ok: true, logs, page, pageSize, total });
}
