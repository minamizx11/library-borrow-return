import { LIMIT_STATUSES, MASKED_NATIONAL_ID, ROLES } from "./constants";
import { prisma } from "./prisma";
import type { StudentDTO } from "./serializers";

export type { StudentDTO } from "./serializers";

/** รายชื่อนักศึกษาพร้อมจำนวนประวัติการยืมและจำนวนรายการที่ค้างอยู่ (ไม่เปิดเผย national_id จริง) */
export async function getStudentsWithCounts(): Promise<StudentDTO[]> {
  const [students, totalGroups, activeGroups] = await Promise.all([
    prisma.user.findMany({
      where: { role: ROLES.STUDENT },
      orderBy: { studentId: "asc" },
    }),
    prisma.borrowRecord.groupBy({ by: ["userId"], _count: { _all: true } }),
    prisma.borrowRecord.groupBy({
      by: ["userId"],
      where: { status: { in: [...LIMIT_STATUSES] } },
      _count: { _all: true },
    }),
  ]);

  const totalMap = new Map(totalGroups.map((group) => [group.userId, group._count._all]));
  const activeMap = new Map(activeGroups.map((group) => [group.userId, group._count._all]));

  return students
    .filter((student) => Boolean(student.studentId))
    .map((student) => ({
      id: student.id,
      studentId: student.studentId ?? "",
      fullName: student.fullName,
      department: student.department,
      level: student.level,
      nationalIdMasked: student.nationalId ? MASKED_NATIONAL_ID : null,
      isActive: student.isActive,
      createdAt: student.createdAt,
      borrowCount: totalMap.get(student.id) ?? 0,
      activeCount: activeMap.get(student.id) ?? 0,
    }));
}
