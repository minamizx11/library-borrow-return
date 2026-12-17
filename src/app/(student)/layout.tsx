import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { StudentNavbar } from "@/components/StudentNavbar";
import { getCurrentUser } from "@/lib/auth";
import { COLLEGE_NAME, FINE_PER_DAY, LOAN_DAYS, MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { getCurrentBuddhistYear } from "@/lib/date";

/** Layout ฝั่งนักศึกษา — ตรวจสอบเซสชันซ้ำที่ฝั่งเซิร์ฟเวอร์ + Top Navbar (ไม่มีเมนู Admin สำหรับนักศึกษา) */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <StudentNavbar
        user={{ fullName: user.fullName, role: user.role, studentId: user.studentId }}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      <footer className="no-print border-t border-line/70 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1.5 px-4 py-5 text-center text-xs text-ink-muted sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <span>
            © {getCurrentBuddhistYear()} ห้องสมุด{COLLEGE_NAME} · ระบบยืม–คืนหนังสือออนไลน์
          </span>
          <span className="tabular-nums">
            ยืมสูงสุด {MAX_ACTIVE_BORROWS} เล่ม · ครั้งละ {LOAN_DAYS} วัน · ค่าปรับ {FINE_PER_DAY} บาท/วัน
          </span>
        </div>
      </footer>
    </div>
  );
}
