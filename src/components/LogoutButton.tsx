"use client";

import clsx from "clsx";
import { Loader2, LogOut } from "lucide-react";
import { useState } from "react";
import { useToast } from "./Toast";

type LogoutButtonProps = {
  className?: string;
  label?: string;
  compact?: boolean;
};

/** ปุ่มออกจากระบบ — ล้างเซสชันฝั่งเซิร์ฟเวอร์แล้วพากลับหน้า /login */
export function LogoutButton({ className, label = "ออกจากระบบ", compact = false }: LogoutButtonProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout failed");
      toast("ออกจากระบบเรียบร้อยแล้ว", "success");
      // Hard Navigation ไปหน้าเข้าสู่ระบบเพื่อล้างสถานะ Client ทั้งหมดอย่างแน่นอน
      window.location.replace("/login");
    } catch {
      toast("ไม่สามารถออกจากระบบได้ กรุณาลองใหม่อีกครั้ง", "error");
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-label={compact ? label : undefined}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="h-4 w-4" aria-hidden="true" />
      )}
      {!compact ? <span>{loading ? "กำลังออกจากระบบ..." : label}</span> : null}
    </button>
  );
}
