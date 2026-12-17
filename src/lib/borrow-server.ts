import { FINE_PER_DAY } from "./constants";
import { getOverdueDays, startOfTodayBangkok } from "./date";
import { prisma } from "./prisma";
import { getLibrarySettings } from "./settings";

/**
 * ปรับสถานะรายการที่เลยกำหนดคืนให้เป็น "overdue" โดยอัตโนมัติ
 * เงื่อนไข: สถานะเป็น borrowed และ due_date อยู่ก่อนเวลา 00:00 น. ของวันนี้ (เวลาไทย)
 * พร้อมคำนวณ/อัปเดตค่าปรับสะสมของรายการเกินกำหนด (5 บาท/วัน/เล่ม) ให้ตรงกับจำนวนวันปัจจุบัน
 * เรียกใช้งานก่อนอ่านข้อมูลในหน้าแดชบอร์ด / การยืม–คืน / ประวัติการยืม / รายงาน และ API ที่เกี่ยวข้อง
 */
export async function syncOverdueRecords(): Promise<number> {
  const now = new Date();
  const cutoff = startOfTodayBangkok(now);
  const settings = await getLibrarySettings();

  const result = await prisma.borrowRecord.updateMany({
    where: {
      status: "borrowed",
      dueDate: { lt: cutoff },
    },
    data: { status: "overdue" },
  });

  // คำนวณค่าปรับของรายการที่เกินกำหนดทั้งหมด (รวมรายการที่เพิ่งเปลี่ยนสถานะเป็น overdue)
  const overdueRecords = await prisma.borrowRecord.findMany({
    where: { status: "overdue" },
    select: { id: true, dueDate: true, fineAmount: true },
  });

  const pendingUpdates = overdueRecords
    .filter((record) => record.dueDate !== null)
    .map((record) => ({
      id: record.id,
      currentFine: record.fineAmount,
      nextFine: getOverdueDays(record.dueDate, now) * settings.finePerDay,
    }))
    .filter((item) => item.nextFine !== item.currentFine);

  if (pendingUpdates.length > 0) {
    await prisma.$transaction(
      pendingUpdates.map((item) =>
        prisma.borrowRecord.update({
          where: { id: item.id },
          data: { fineAmount: item.nextFine },
        }),
      ),
    );
  }

  return result.count;
}
