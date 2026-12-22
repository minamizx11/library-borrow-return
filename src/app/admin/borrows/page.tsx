import type { Metadata } from "next";
import { BorrowsManager } from "@/components/admin/BorrowsManager";
import { getCurrentUser } from "@/lib/auth";
import { refreshOverdue } from "@/lib/borrow-service";
import { BORROW_TABS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getStudentsWithCounts } from "@/lib/queries";
import { serializeBook, serializeRecord } from "@/lib/serializers";

export const metadata: Metadata = {
  title: "จัดการยืม–คืน",
};

type TabKey = (typeof BORROW_TABS)[number]["key"];

/** หน้าจัดการยืม–คืน (Admin Only — ถูกป้องกันโดย Middleware + AdminLayout + API) */
export default async function AdminBorrowsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; scan?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const rawScan = Array.isArray(params.scan) ? params.scan[0] : params.scan;
  const initialTab: TabKey = BORROW_TABS.some((tab) => tab.key === rawTab) ? (rawTab as TabKey) : "all";
  const initialScan = rawScan === "1";

  await refreshOverdue();

  const [recordsRaw, students, booksRaw, currentUser] = await Promise.all([
    prisma.borrowRecord.findMany({
      include: { user: true, book: true, approver: true },
      orderBy: [{ createdAt: "desc" }],
    }),
    getStudentsWithCounts(),
    prisma.book.findMany({ orderBy: { bookCode: "asc" } }),
    getCurrentUser(),
  ]);

  const handlerIds = Array.from(
    new Set(
      recordsRaw
        .map((record) => record.fineHandledBy)
        .filter((id): id is number => typeof id === "number"),
    ),
  );
  const handlers =
    handlerIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: handlerIds } },
          select: { id: true, fullName: true },
        })
      : [];
  const handlerNameById = new Map(handlers.map((handler) => [handler.id, handler.fullName]));

  const now = new Date();
  const records = recordsRaw.map((record) => ({
    ...serializeRecord(record, now),
    fineHandlerName: record.fineHandledBy ? handlerNameById.get(record.fineHandledBy) ?? null : null,
  }));
  const books = booksRaw.map(serializeBook);

  return (
    <BorrowsManager
      records={records}
      students={students}
      books={books}
      initialTab={initialTab}
      initialScan={initialScan}
      currentAdminName={currentUser?.fullName ?? "ผู้ดูแลระบบ"}
    />
  );
}
