import { daysUntilDue, getActivityDate, getOverdueDays } from "./borrow";
import { syncOverdueRecords } from "./borrow-server";
import { prisma } from "./prisma";
import { getLibrarySettings } from "./settings";

export type NotificationType = "overdue" | "due_soon" | "approval" | "returned";

export type StudentNotification = {
  id: string;
  recordId: number;
  bookId: number;
  bookTitle: string;
  bookCode: string;
  type: NotificationType;
  status: string;
  title: string;
  message: string;
  createdAt: string;
  dueDate: string | null;
  fineAmount: number;
  isImportant: boolean;
  href: string;
};

export type NotificationPayload = {
  items: StudentNotification[];
  importantCount: number;
  finePerDay: number;
  counts: {
    all: number;
    overdue: number;
    due_soon: number;
    approval: number;
    returned: number;
  };
};

export async function getStudentNotifications(userId: number): Promise<NotificationPayload> {
  await syncOverdueRecords();
  const [settings, records] = await Promise.all([
    getLibrarySettings(),
    prisma.borrowRecord.findMany({
      where: {
        userId,
        status: { in: ["borrowed", "rejected", "overdue", "returned"] },
      },
      include: {
        book: { select: { id: true, title: true, bookCode: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: 80,
    }),
  ]);

  const now = new Date();
  const items: StudentNotification[] = [];

  for (const r of records) {
    const activityDate = getActivityDate(r).toISOString();
    const dueIso = r.dueDate ? r.dueDate.toISOString() : null;

    if (r.status === "overdue") {
      const overdueDays = getOverdueDays(r.dueDate, now);
      const fineAmount = overdueDays * settings.finePerDay;
      items.push({
        id: `overdue-${r.id}`,
        recordId: r.id,
        bookId: r.book.id,
        bookTitle: r.book.title,
        bookCode: r.book.bookCode,
        type: "overdue",
        status: r.status,
        title: "เกินกำหนดคืนหนังสือ",
        message:
          overdueDays > 0
            ? `เกินกำหนดแล้ว ${overdueDays} วัน · ค่าปรับสะสม ${fineAmount.toLocaleString("th-TH")} บาท (${settings.finePerDay} บาท/วัน)`
            : `หนังสือเกินกำหนดคืนแล้ว กรุณานำส่งคืนโดยเร็ว`,
        createdAt: activityDate,
        dueDate: dueIso,
        fineAmount,
        isImportant: true,
        href: "/my-borrows",
      });
      continue;
    }

    if (r.status === "borrowed") {
      const remaining = r.dueDate ? daysUntilDue(r.dueDate, now) : 999;

      // อนุมัติคำขอยืม
      items.push({
        id: `approval-borrowed-${r.id}`,
        recordId: r.id,
        bookId: r.book.id,
        bookTitle: r.book.title,
        bookCode: r.book.bookCode,
        type: "approval",
        status: r.status,
        title: "อนุมัติคำขอยืมแล้ว",
        message: "คำขอยืมของคุณได้รับการอนุมัติเรียบร้อย สามารถติดตามกำหนดคืนได้ในหน้าการยืมของฉัน",
        createdAt: activityDate,
        dueDate: dueIso,
        fineAmount: 0,
        isImportant: false,
        href: `/books/${r.book.id}`,
      });

      // ใกล้ครบกำหนดคืน (ไม่เกิน 2 วัน)
      if (remaining >= 0 && remaining <= 2) {
        items.push({
          id: `due-soon-${r.id}`,
          recordId: r.id,
          bookId: r.book.id,
          bookTitle: r.book.title,
          bookCode: r.book.bookCode,
          type: "due_soon",
          status: r.status,
          title: remaining === 0 ? "ครบกำหนดคืนวันนี้" : `ใกล้ครบกำหนดคืน (เหลือ ${remaining} วัน)`,
          message: `กรุณานำส่งคืนภายในกำหนดเพื่อหลีกเลี่ยงค่าปรับ ${settings.finePerDay} บาท/วัน`,
          createdAt: now.toISOString(),
          dueDate: dueIso,
          fineAmount: 0,
          isImportant: true,
          href: "/my-borrows",
        });
      }
      continue;
    }

    if (r.status === "rejected") {
      items.push({
        id: `approval-rejected-${r.id}`,
        recordId: r.id,
        bookId: r.book.id,
        bookTitle: r.book.title,
        bookCode: r.book.bookCode,
        type: "approval",
        status: r.status,
        title: "ปฏิเสธคำขอยืม",
        message: r.note ? `เหตุผล: ${r.note}` : "คำขอยืมไม่ได้รับการอนุมัติ กรุณาติดต่อเจ้าหน้าที่ห้องสมุด",
        createdAt: activityDate,
        dueDate: null,
        fineAmount: 0,
        isImportant: true,
        href: `/books/${r.book.id}`,
      });
      continue;
    }

    if (r.status === "returned") {
      items.push({
        id: `returned-${r.id}`,
        recordId: r.id,
        bookId: r.book.id,
        bookTitle: r.book.title,
        bookCode: r.book.bookCode,
        type: "returned",
        status: r.status,
        title: "รับคืนเรียบร้อยแล้ว",
        message:
          r.fineAmount > 0
            ? `เจ้าหน้าที่รับคืนหนังสือแล้ว (ค่าปรับ ${r.fineAmount.toLocaleString("th-TH")} บาท)`
            : "เจ้าหน้าที่รับคืนหนังสือเรียบร้อย ขอบคุณที่ใช้บริการห้องสมุด",
        createdAt: activityDate,
        dueDate: dueIso,
        fineAmount: r.fineAmount,
        isImportant: false,
        href: "/my-borrows",
      });
    }
  }

  // เรียงรายการสำคัญขึ้นก่อนสำหรับ overdue / due_soon แล้วตามด้วยเวลาล่าสุด
  const priority: Record<NotificationType, number> = {
    overdue: 0,
    due_soon: 1,
    approval: 2,
    returned: 3,
  };

  items.sort((a, b) => {
    const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (a.type === "overdue" || b.type === "overdue") {
      if (a.type !== b.type) return priority[a.type] - priority[b.type];
    }
    return timeDiff;
  });

  const counts = {
    all: items.length,
    overdue: items.filter((i) => i.type === "overdue").length,
    due_soon: items.filter((i) => i.type === "due_soon").length,
    approval: items.filter((i) => i.type === "approval").length,
    returned: items.filter((i) => i.type === "returned").length,
  };

  const importantCount = items.filter((i) => i.isImportant).length;

  return {
    items,
    importantCount,
    finePerDay: settings.finePerDay,
    counts,
  };
}
