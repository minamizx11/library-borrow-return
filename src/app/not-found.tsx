import { BookX, Home } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="card w-full max-w-lg p-8 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <BookX className="h-8 w-8" />
        </div>
        <p className="mt-5 font-display text-sm font-semibold tracking-[0.2em] text-accent-dark">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-ink">ไม่พบหน้าที่คุณต้องการ</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          หน้าที่คุณกำลังค้นหาอาจถูกย้ายหรือลบออกไปแล้ว กรุณากลับไปยังหน้าหลักของระบบยืม–คืนหนังสือ
        </p>
        <Link href="/" className="btn-primary mt-6 w-full sm:w-auto">
          <Home className="h-4 w-4" />
          กลับสู่หน้าหลัก
        </Link>
      </div>
    </div>
  );
}
