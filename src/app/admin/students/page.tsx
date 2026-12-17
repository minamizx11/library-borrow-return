import type { Metadata } from "next";
import { StudentsManager } from "@/components/admin/StudentsManager";
import { getStudentsWithCounts } from "@/lib/queries";

export const metadata: Metadata = {
  title: "จัดการนักศึกษา",
};

/** หน้าจัดการข้อมูลนักศึกษา (Admin Only) — ส่งข้อมูลที่ปกปิดเลขบัตรประชาชนแล้วเท่านั้น */
export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialQuery = (Array.isArray(params.q) ? params.q[0] : params.q) ?? "";
  const students = await getStudentsWithCounts();
  return <StudentsManager students={students} initialQuery={initialQuery} />;
}
