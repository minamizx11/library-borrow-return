import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ",
};

/** ตรวจว่าเป็นเส้นทางภายในที่ปลอดภัย (กัน open redirect) */
function safeNextPath(raw: string | undefined): string {
  return typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "";
}

/** หน้าเข้าสู่ระบบ (สาธารณะ) — แบ่ง 2 แท็บสำหรับนักศึกษาและผู้ดูแลระบบ */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = safeNextPath(rawNext);

  // ตรวจสอบกับฐานข้อมูลจริง (ไม่เชื่อ JWT อย่างเดียว) — คุกกี้เก่าที่ผู้ใช้ไม่มีอยู่/ถูกระงับจะไม่ทำให้วนลูป
  const user = await getCurrentUser();
  if (user) {
    if (user.role === "admin") {
      redirect(nextPath.startsWith("/admin") ? nextPath : "/admin/dashboard");
    }
    redirect(nextPath && !nextPath.startsWith("/admin") ? nextPath : "/books");
  }

  return <LoginForm nextPath={nextPath} />;
}
