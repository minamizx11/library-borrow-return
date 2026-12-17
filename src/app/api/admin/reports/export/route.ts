import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { syncOverdueRecords } from "@/lib/borrow-server";
import { FINE_PER_DAY, ROLES, STATUS_META } from "@/lib/constants";
import { buildCsv } from "@/lib/csv";
import {
  THAI_MONTHS_FULL,
  bangkokMonthStart,
  bangkokYearMonth,
  calendarDaysBetween,
  formatThaiDate,
  formatThaiDateTime,
  getOverdueDays,
} from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseMonthKey(raw: string | null): { year: number; month: number } {
  const now = bangkokYearMonth(new Date());
  if (!raw) return now;
  const match = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!match) return now;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return now;
  return { year, month: month - 1 };
}

function inMonthRange(date: Date | null | undefined, start: Date, end: Date): boolean {
  if (!date) return false;
  const time = date.getTime();
  return time >= start.getTime() && time < end.getTime();
}

/**
 * GET /api/admin/reports/export?month=YYYY-MM — ส่งออกรายงานการยืม–คืนรายเดือนเป็นไฟล์ CSV (Admin Only)
 * ใส่ BOM UTF-8 ที่ต้นไฟล์เพื่อให้ Excel อ่านภาษาไทยได้ถูกต้อง
 */
export async function GET(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    const rawMonth = new URL(request.url).searchParams.get("month");
    const { year, month } = parseMonthKey(rawMonth);
    const start = bangkokMonthStart(year, month);
    const end = bangkokMonthStart(year, month + 1);
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
    const monthLabel = `${THAI_MONTHS_FULL[month]} ${year + 543}`;

    await syncOverdueRecords();

    const records = await prisma.borrowRecord.findMany({
      where: {
        OR: [
          { createdAt: { gte: start, lt: end } },
          { borrowDate: { gte: start, lt: end } },
          { returnedAt: { gte: start, lt: end } },
        ],
      },
      include: { user: true, book: true, approver: true },
      orderBy: [{ updatedAt: "desc" }],
    });

    const now = new Date();
    const header = [
      "ลำดับ",
      "รหัสรายการ",
      "สถานะ",
      "รหัสนักศึกษา",
      "ชื่อ–นามสกุล",
      "แผนกวิชา",
      "ระดับชั้น",
      "รหัสหนังสือ",
      "ชื่อหนังสือ",
      "หมวดหมู่",
      "วันที่ยื่นคำขอ",
      "วันที่ยืม",
      "กำหนดคืน",
      "วันที่คืน",
      "เกินกำหนด (วัน)",
      "ค่าปรับ (บาท)",
      "ผู้ดำเนินการ",
      "หมายเหตุ",
    ];

    const rows: unknown[][] = [header];

    records.forEach((record, index) => {
      const status = record.status;
      const overdueDays =
        status === "returned"
          ? record.dueDate && record.returnedAt
            ? Math.max(0, calendarDaysBetween(record.returnedAt, record.dueDate))
            : 0
          : status === "overdue"
            ? getOverdueDays(record.dueDate, now)
            : 0;
      const fine =
        status === "returned" ? record.fineAmount : status === "overdue" ? overdueDays * FINE_PER_DAY : 0;

      rows.push([
        index + 1,
        record.id,
        STATUS_META[status]?.label ?? status,
        record.user.studentId ?? "",
        record.user.fullName,
        record.user.department ?? "",
        record.user.level ?? "",
        record.book.bookCode,
        record.book.title,
        record.book.category,
        formatThaiDateTime(record.createdAt),
        record.borrowDate ? formatThaiDate(record.borrowDate, "long") : "",
        record.dueDate ? formatThaiDate(record.dueDate, "long") : "",
        record.returnedAt ? formatThaiDate(record.returnedAt, "long") : "",
        overdueDays > 0 ? overdueDays : "",
        fine > 0 ? fine : 0,
        record.approver?.fullName ?? "",
        record.note ?? "",
      ]);
    });

    // แถวสรุปท้ายไฟล์ (เว้นบรรทัดเพื่อให้แยกส่วนจากตารางหลักได้ชัดเจน)
    rows.push([]);
    rows.push([`สรุปรายงานประจำเดือน${monthLabel} (${monthKey})`]);
    rows.push(["รายการเคลื่อนไหวในเดือนนี้", records.length, "รายการ"]);
    const returnedInMonth = records.filter((r) => r.status === "returned" && inMonthRange(r.returnedAt, start, end));
    const finesInMonth = returnedInMonth.reduce((sum, r) => sum + r.fineAmount, 0);
    rows.push(["รับคืนในเดือนนี้", returnedInMonth.length, "รายการ"]);
    rows.push(["ค่าปรับที่จัดเก็บได้ในเดือนนี้", finesInMonth, "บาท"]);
    rows.push([`อัตราค่าปรับ`, `${FINE_PER_DAY} บาท/วัน/เล่ม`]);
    rows.push([`วันที่ส่งออก`, formatThaiDateTime(now)]);
    rows.push([`ผู้ส่งออก`, auth.user.fullName]);

    const csv = buildCsv(rows);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kantang-library-report-${monthKey}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[REPORT_EXPORT_ERROR]", error);
    return NextResponse.json({ error: "ไม่สามารถส่งออกรายงานได้ กรุณาลองใหม่อีกครั้ง" }, { status: 500 });
  }
}
