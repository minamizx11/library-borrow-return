"use client";

import { Printer } from "lucide-react";

/** ปุ่มพิมพ์รายงาน (เรียกหน้าต่างพิมพ์ของเบราว์เซอร์) */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-maroon transition hover:bg-primary-hover"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      พิมพ์รายงาน
    </button>
  );
}
