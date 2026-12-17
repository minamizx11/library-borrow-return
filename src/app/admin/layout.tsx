import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: {
    default: "ผู้ดูแลระบบ",
    template: "%s | ผู้ดูแลระบบ ห้องสมุดวิทยาลัยการอาชีพกันตัง",
  },
};

/**
 * Layout ฝั่งผู้ดูแลระบบ — ตรวจสอบ role === "admin" ซ้ำที่ฝั่งเซิร์ฟเวอร์ทุกครั้ง
 * (ป้องกันกรณีข้าม Middleware หรือเซสชันหมดอายุ/ถูกระงับระหว่างใช้งาน)
 * พร้อมแถบหัวด้านบน (ค้นหาด่วน / สแกนบาร์โค้ด / Light–Dark / กระดิ่งแจ้งเตือน)
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/books");

  const [pendingCount, overdueCount, pendingRaw] = await Promise.all([
    prisma.borrowRecord.count({ where: { status: "pending" } }),
    prisma.borrowRecord.count({ where: { status: "overdue" } }),
    prisma.borrowRecord.findMany({
      where: { status: "pending" },
      select: {
        id: true,
        createdAt: true,
        user: { select: { fullName: true, studentId: true } },
        book: { select: { title: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 6,
    }),
  ]);

  const pendingItems = pendingRaw.map((record) => ({
    id: record.id,
    studentName: record.user.fullName,
    studentId: record.user.studentId,
    bookTitle: record.book.title,
    createdAt: record.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-[#F2EEE9]">
      <AdminSidebar adminName={user.fullName} username={user.username ?? "admin"} />
      <div className="lg:pl-64 print:pl-0">
        <AdminTopbar pendingCount={pendingCount} overdueCount={overdueCount} pendingItems={pendingItems} />
        <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-5 sm:px-6 lg:px-8 lg:pt-8 print:max-w-none print:px-0 print:pt-0">
          {children}
        </main>
      </div>
    </div>
  );
}
