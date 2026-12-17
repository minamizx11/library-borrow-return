import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, isUniqueConstraintError, readJsonBody } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { parseCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { studentCreateSchema, type StudentCreateInput } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REQUIRED_COLUMNS = ["student_id", "national_id", "full_name", "department", "level"] as const;
const MAX_IMPORT_ROWS = 1000;
const MAX_CSV_LENGTH = 1024 * 1024; // 1 MB

type SkippedRow = {
  row: number;
  studentId: string;
  fullName: string;
  reason: string;
};

/**
 * POST /api/admin/students/import — นำเข้ารายชื่อนักศึกษาแบบกลุ่มจากไฟล์ CSV (Admin Only)
 * Body: { csv: string } — คอลัมน์ที่ต้องมี: student_id, national_id, full_name, department, level
 * ตรวจสอบข้อมูลซ้ำทั้งภายในไฟล์และกับฐานข้อมูลก่อนบันทึกแถวที่ถูกต้อง (ไม่ส่งเลขบัตรประชาชนกลับในผลลัพธ์)
 */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  const csv =
    body && typeof body === "object" ? (body as { csv?: unknown }).csv : undefined;
  const dryRun =
    body && typeof body === "object" ? Boolean((body as { dryRun?: unknown }).dryRun) : false;

  if (typeof csv !== "string" || csv.trim() === "") {
    return errorResponse("ไม่พบข้อมูลไฟล์ CSV กรุณาเลือกไฟล์แล้วลองใหม่อีกครั้ง", 400);
  }
  if (csv.length > MAX_CSV_LENGTH) {
    return errorResponse("ไฟล์ CSV มีขนาดใหญ่เกินไป (รองรับไม่เกิน 1 MB)", 400);
  }

  try {
    const rows = parseCsv(csv);
    if (rows.length === 0) return errorResponse("ไม่พบข้อมูลในไฟล์ CSV", 400);

    const header = rows[0].map((cell) => cell.trim().toLowerCase().replace(/^\uFEFF/, ""));
    const missing = REQUIRED_COLUMNS.filter((column) => !header.includes(column));
    if (missing.length > 0) {
      return errorResponse(
        `หัวคอลัมน์ไม่ครบตามรูปแบบที่กำหนด (ขาด: ${missing.join(", ")}) — ต้องมี ${REQUIRED_COLUMNS.join(", ")}`,
        400,
      );
    }

    const columnIndex = Object.fromEntries(
      REQUIRED_COLUMNS.map((column) => [column, header.indexOf(column)]),
    ) as Record<(typeof REQUIRED_COLUMNS)[number], number>;

    const dataRows = rows
      .slice(1)
      .filter((cells) => cells.some((cell) => cell.trim() !== ""));

    if (dataRows.length === 0) {
      return errorResponse("ไม่พบแถวข้อมูลนักศึกษาในไฟล์ CSV", 400);
    }
    if (dataRows.length > MAX_IMPORT_ROWS) {
      return errorResponse(`รองรับการนำเข้าครั้งละไม่เกิน ${MAX_IMPORT_ROWS} รายการ`, 400);
    }

    const skipped: SkippedRow[] = [];
    const candidates: { row: number; data: StudentCreateInput }[] = [];
    const seenStudentIds = new Set<string>();
    const seenNationalIds = new Set<string>();

    dataRows.forEach((cells, index) => {
      const rowNumber = index + 2; // แถวที่ 1 คือหัวตาราง
      const raw = {
        studentId: (cells[columnIndex.student_id] ?? "").trim(),
        nationalId: (cells[columnIndex.national_id] ?? "").trim(),
        fullName: (cells[columnIndex.full_name] ?? "").trim(),
        department: (cells[columnIndex.department] ?? "").trim(),
        level: (cells[columnIndex.level] ?? "").trim(),
      };

      const parsed = studentCreateSchema.safeParse(raw);
      if (!parsed.success) {
        skipped.push({
          row: rowNumber,
          studentId: raw.studentId,
          fullName: raw.fullName,
          reason: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
        });
        return;
      }

      const data = parsed.data;
      if (seenStudentIds.has(data.studentId)) {
        skipped.push({
          row: rowNumber,
          studentId: data.studentId,
          fullName: data.fullName,
          reason: "รหัสนักศึกษาซ้ำกับแถวก่อนหน้าในไฟล์",
        });
        return;
      }
      if (seenNationalIds.has(data.nationalId)) {
        skipped.push({
          row: rowNumber,
          studentId: data.studentId,
          fullName: data.fullName,
          reason: "เลขบัตรประชาชนซ้ำกับแถวก่อนหน้าในไฟล์",
        });
        return;
      }

      seenStudentIds.add(data.studentId);
      seenNationalIds.add(data.nationalId);
      candidates.push({ row: rowNumber, data });
    });

    // ตรวจสอบข้อมูลซ้ำกับฐานข้อมูลก่อนบันทึก
    const existing =
      candidates.length > 0
        ? await prisma.user.findMany({
            where: {
              OR: [
                { studentId: { in: candidates.map((item) => item.data.studentId) } },
                { nationalId: { in: candidates.map((item) => item.data.nationalId) } },
              ],
            },
            select: { studentId: true, nationalId: true },
          })
        : [];
    const existingStudentIds = new Set(
      existing.map((item) => item.studentId).filter((value): value is string => Boolean(value)),
    );
    const existingNationalIds = new Set(
      existing.map((item) => item.nationalId).filter((value): value is string => Boolean(value)),
    );

    let imported = 0;
    for (const candidate of candidates) {
      const data = candidate.data;
      if (existingStudentIds.has(data.studentId)) {
        skipped.push({
          row: candidate.row,
          studentId: data.studentId,
          fullName: data.fullName,
          reason: "รหัสนักศึกษานี้มีอยู่ในระบบแล้ว",
        });
        continue;
      }
      if (existingNationalIds.has(data.nationalId)) {
        skipped.push({
          row: candidate.row,
          studentId: data.studentId,
          fullName: data.fullName,
          reason: "เลขบัตรประชาชนนี้มีอยู่ในระบบแล้ว",
        });
        continue;
      }

      try {
        if (!dryRun) {
          await prisma.user.create({
            data: {
              role: ROLES.STUDENT,
              studentId: data.studentId,
              nationalId: data.nationalId,
              fullName: data.fullName,
              department: data.department,
              level: data.level,
              isActive: true,
            },
          });
          imported += 1;
        } else {
          imported += 1;
        }
        existingStudentIds.add(data.studentId);
        existingNationalIds.add(data.nationalId);
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          skipped.push({
            row: candidate.row,
            studentId: data.studentId,
            fullName: data.fullName,
            reason: "ข้อมูลซ้ำกับที่มีอยู่ในระบบ",
          });
        } else {
          throw error;
        }
      }
    }

    skipped.sort((a, b) => a.row - b.row);
    if (!dryRun && imported > 0) {
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        action: "STUDENT_IMPORT",
        targetType: "student",
        summary: `นำเข้าข้อมูลนักศึกษา CSV จำนวน ${imported} คน`,
      });
    }
    const message =
      imported > 0
        ? `นำเข้าข้อมูลนักศึกษาสำเร็จ ${imported} คน${skipped.length > 0 ? ` (ข้าม ${skipped.length} รายการ)` : ""}`
        : `ไม่สามารถนำเข้าข้อมูลได้ — พบข้อผิดพลาด ${skipped.length} รายการ`;

    return NextResponse.json({
      ok: imported > 0,
      message,
      totalRows: dataRows.length,
      imported,
      skipped,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
