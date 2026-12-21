import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";
import { getLibrarySettings } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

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

  // ดึงกติกาจากฐานข้อมูลจริง (มี fallback เป็นค่าคงที่จาก constants.ts กรณี query ผิดพลาด)
  const [settings, totalTitles, totalCategories] = await Promise.all([
    getLibrarySettings().catch(() => null),
    prisma.book.count().catch(() => 0),
    prisma.book
      .groupBy({ by: ["category"] })
      .then((cats) => cats.length)
      .catch(() => 0),
  ]);

  // บัญชีทดสอบด่วน (เฉพาะโหมดพัฒนา) — อ้างอิงจาก prisma/seed.ts (role ที่มีจริงใน DB คือ student และ admin เท่านั้น)
  const enableDemoLogin = process.env.NODE_ENV !== "production";
  const demoAccounts = enableDemoLogin
    ? {
        student: [
          {
            studentId: "6601100001",
            nationalId: "1103700012346",
            label: "นักศึกษา 1 – เทคโนโลยีธุรกิจดิจิทัล",
          },
          {
            studentId: "6601100002",
            nationalId: "1509900123453",
            label: "นักศึกษา 2 – การบัญชี",
          },
          {
            studentId: "6601100003",
            nationalId: "1200500234562",
            label: "นักศึกษา 3 – ช่างไฟฟ้ากำลัง",
          },
        ],
        admin: [
          {
            username: "admin",
            password: "admin1234",
            label: "ผู้ดูแลระบบ (admin)",
          },
        ],
      }
    : undefined;

  return (
    <LoginForm
      nextPath={nextPath}
      settings={settings ?? undefined}
      stats={{
        totalTitles,
        totalCategories,
      }}
      enableDemoLogin={enableDemoLogin}
      demoAccounts={demoAccounts}
    />
  );
}
