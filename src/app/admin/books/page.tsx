import type { Metadata } from "next";
import { BooksManager } from "@/components/admin/BooksManager";
import { prisma } from "@/lib/prisma";
import { serializeBook } from "@/lib/serializers";

export const metadata: Metadata = {
  title: "จัดการคลังหนังสือ",
};

/** หน้าจัดการคลังหนังสือ (Admin Only) */
export default async function AdminBooksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialQuery = (Array.isArray(params.q) ? params.q[0] : params.q) ?? "";
  const booksRaw = await prisma.book.findMany({ orderBy: { bookCode: "asc" } });
  const books = booksRaw.map(serializeBook);
  return <BooksManager books={books} initialQuery={initialQuery} />;
}
