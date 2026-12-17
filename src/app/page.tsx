import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

/** หน้าแรก — พาผู้ใช้ไปยังหน้าหลักตามสิทธิ์ (นักศึกษา → /books, ผู้ดูแลระบบ → /admin/dashboard) */
export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  redirect(user.role === "admin" ? "/admin/dashboard" : "/books");
}
