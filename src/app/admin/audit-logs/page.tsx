import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatThaiDateTime } from "@/lib/date";

export const metadata: Metadata = { title: "ประวัติการทำงาน" };

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; q?: string; page?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const action = params.action?.trim() ?? "";
  const q = params.q?.trim() ?? "";
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const pageSize = 30;
  const where = {
    ...(action ? { action } : {}),
    ...(q ? { OR: [{ summary: { contains: q } }, { actorName: { contains: q } }, { targetId: { contains: q } }] } : {}),
  };
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.auditLog.count({ where }),
  ]);
  const actions = await prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">ประวัติการทำงาน</h1>
        <p className="page-subtitle">บันทึกการดำเนินการสำคัญของเจ้าหน้าที่</p>
      </header>
      <form method="get" className="card flex flex-col gap-3 p-4 sm:flex-row">
        <input name="q" defaultValue={q} className="input flex-1" placeholder="ค้นหาผู้ทำรายการหรือรายละเอียด" />
        <select name="action" defaultValue={action} className="select sm:w-64">
          <option value="">ทุกประเภทการกระทำ</option>
          {actions.map((item) => <option key={item.action} value={item.action}>{item.action}</option>)}
        </select>
        <button type="submit" className="btn-primary">ค้นหา</button>
      </form>
      <section className="card overflow-hidden">
        <div className="table-wrapper">
          <table className="data-table">
            <thead><tr><th>เวลา</th><th>ผู้ดำเนินการ</th><th>การกระทำ</th><th>รายละเอียด</th><th>เป้าหมาย</th></tr></thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="tabular-nums whitespace-nowrap">{formatThaiDateTime(log.createdAt)}</td>
                  <td className="font-medium">{log.actorName}</td>
                  <td><span className="badge bg-primary-soft text-primary">{log.action}</span></td>
                  <td>{log.summary}</td>
                  <td className="tabular-nums text-ink-muted">{log.targetType}{log.targetId ? ` · ${log.targetId}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {logs.length === 0 ? <p className="p-6 text-center text-sm text-ink-muted">ยังไม่มีประวัติการทำงาน</p> : null}
      </section>
    </div>
  );
}
