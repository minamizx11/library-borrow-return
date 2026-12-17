import { prisma } from "./prisma";

export type AuditLogInput = {
  actorId?: number | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId?: string | number | null;
  summary: string;
};

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName: input.actorName,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId == null ? null : String(input.targetId),
        summary: input.summary,
      },
    });
  } catch (error) {
    console.error("[audit] ไม่สามารถบันทึกประวัติการทำงาน:", error);
  }
}
