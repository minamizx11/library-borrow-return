import type { Metadata } from "next";
import { BorrowsManager } from "@/components/admin/BorrowsManager";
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
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initialTab: TabKey = BORROW_TABS.some((tab) => tab.key === rawTab) ? (rawTab as TabKey) : "all";

  await refreshOverdue();

  const [recordsRaw, students, booksRaw] = await Promise.all([
    prisma.borrowRecord.findMany({
      include: { user: true, book: true, approver: true },
      orderBy: [{ createdAt: "desc" }],
    }),
    getStudentsWithCounts(),
    prisma.book.findMany({ orderBy: { bookCode: "asc" } }),
  ]);

  const now = new Date();
  const records = recordsRaw.map((record) => serializeRecord(record, now));
  const books = booksRaw.map(serializeBook);

  return <BorrowsManager records={records} students={students} books={books} initialTab={initialTab} />;
}
