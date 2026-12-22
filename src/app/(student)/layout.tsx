import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { StudentBottomNav } from "@/components/student/StudentBottomNav";
import { StudentSidebar } from "@/components/StudentSidebar";
import { StudentTopbar } from "@/components/StudentTopbar";
import { getCurrentUser } from "@/lib/auth";
import { COLLEGE_NAME, FINE_PER_DAY, LOAN_DAYS, MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { getCurrentBuddhistYear } from "@/lib/date";

/** Layout ฝั่งนักศึกษา — ใช้โครงสร้าง Sidebar + Topbar แบบเดียวกับหน้าผู้ดูแลระบบ */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-canvas">
      <StudentSidebar
        user={{ fullName: user.fullName, role: user.role, studentId: user.studentId }}
      />
      <div className="flex min-h-screen flex-col lg:pl-64 print:pl-0">
        <StudentTopbar isAdmin={user.role === "admin"} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8 print:max-w-none print:px-0 print:pb-0 print:pt-0">
          {children}
        </main>
        <footer className="no-print border-t border-line/70 bg-surface/60">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1.5 px-4 pb-24 pt-5 text-center text-xs text-ink-muted sm:px-6 sm:text-left lg:px-8 lg:pb-5">
            <span>
              © {getCurrentBuddhistYear()} ห้องสมุด{COLLEGE_NAME} · ระบบยืม–คืนหนังสือออนไลน์
            </span>
            <span className="tabular-nums">
              ยืมสูงสุด {MAX_ACTIVE_BORROWS} เล่ม · ครั้งละ {LOAN_DAYS} วัน · ค่าปรับ {FINE_PER_DAY} บาท/วัน
            </span>
          </div>
        </footer>
      </div>

      {/* แถบเมนูล่างสำหรับมือถือ (lg:hidden) */}
      <StudentBottomNav />
    </div>
  );
}
