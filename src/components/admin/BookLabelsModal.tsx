"use client";

import { Printer } from "lucide-react";
import { Modal } from "@/components/Modal";
import { renderCode128Svg } from "@/lib/barcode";
import type { BookDTO } from "@/lib/serializers";

export function BookLabelsModal({
  open,
  books,
  onClose,
}: {
  open: boolean;
  books: BookDTO[];
  onClose: () => void;
}) {
  const labels = books.flatMap((book) =>
    Array.from({ length: Math.min(Math.max(book.totalQty, 1), 100) }, () => book),
  );
  return (
    <Modal open={open} onClose={onClose} title="พิมพ์สติกเกอร์บาร์โค้ด" description="จัดพิมพ์ 3 คอลัมน์ต่อแผ่น A4 ตามจำนวนสำเนา">
      <div id="book-labels-print" className="grid grid-cols-3 gap-2 bg-white">
        {labels.map((book, index) => (
          <article key={`${book.id}-${index}`} className="break-inside-avoid border border-[#B7A9A3] p-2 text-center text-[9px] text-black">
            <p className="font-bold tracking-[0.12em]">ห้องสมุด วก.กันตัง</p>
            <p className="mt-1 truncate font-semibold">{book.title}</p>
            <div className="mx-auto h-11 max-w-[130px] overflow-hidden" dangerouslySetInnerHTML={{ __html: renderCode128Svg(book.bookCode, { height: 44, barWidth: 1.35 }) }} />
            <p className="tabular-nums font-bold">{book.bookCode}</p>
            <p className="truncate text-[8px]">{book.shelfLocation}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 flex justify-end no-print">
        <button type="button" className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />พิมพ์สติกเกอร์</button>
      </div>
    </Modal>
  );
}
