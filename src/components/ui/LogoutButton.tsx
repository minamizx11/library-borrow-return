"use client";

import clsx from "clsx";
import { Loader2, LogOut } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";

type LogoutButtonProps = {
  className?: string;
  label?: string;
  iconOnly?: boolean;
};

/** ปุ่มออกจากระบบ — เรียก API เพื่อล้างคุกกี้ httpOnly แล้วกลับหน้าเข้าสู่ระบบ */
export function LogoutButton({ className, label = "ออกจากระบบ", iconOnly = false }: LogoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const { error } = useToast();

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout failed");
      window.location.href = "/login";
    } catch {
      setLoading(false);
      error("ออกจากระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-label={label}
      title={label}
      className={clsx(
        iconOnly ? "btn-icon" : "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="h-4 w-4" aria-hidden="true" />
      )}
      {!iconOnly ? <span>{loading ? "กำลังออกจากระบบ..." : label}</span> : null}
    </button>
  );
}
