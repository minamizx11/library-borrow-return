"use client";

import { ArrowRight, BookMarked, BookPlus, Hourglass, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { MAX_ACTIVE_BORROWS } from "@/lib/constants";
import { sendJson } from "@/lib/http";

type ExistingStatus = "pending" | "borrowed" | "overdue" | null;

type BorrowButtonProps = {
  bookId: number;
  availableQty: number;
  existingStatus: ExistingStatus;
  inUseCount: number;
};

/**
 * ปุ่ม "ส่งคำขอยืมหนังสือ" พร้อมสถานะตามจริงของผู้ใช้คนนั้น
 * - ยังไม่เคยยืม + มีเล่มว่าง + ไม่เกินโควตา -> ส่งคำขอ (สถานะ pending)
 * - รออนุมัติ / กำลังยืมอยู่แล้ว / หมดชั่วคราว / ครบโควตา -> แสดงข้อความและปุ่มที่เหมาะสม
 */
export function BorrowButton({ bookId, availableQty, existingStatus, inUseCount }: BorrowButtonProps) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [localStatus, setLocalStatus] = useState<ExistingStatus>(existingStatus);

  useEffect(() => {
    setLocalStatus(existingStatus);
  }, [existingStatus]);

  async function handleRequest() {
    if (loading) return;
    setLoading(true);
    const result = await sendJson<{ message: string }>("/api/student/borrows", "POST", { bookId });
    setLoading(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(result.data.message);
    setLocalStatus("pending");
    router.refresh();
  }

  // 1) ส่งคำขอไปแล้วและกำลังรออนุมัติ
  if (localStatus === "pending") {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-status-amber/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 text-status-amberText">
            <Hourglass className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-status-amberText">ส่งคำขอยืมแล้ว · รอผู้ดูแลระบบอนุมัติ</p>
            <p className="mt-0.5 text-xs leading-relaxed text-status-amberText/80">
              ระบบจะตัดจำนวนหนังสือคงเหลือเมื่อคำขอได้รับอนุมัติ และกำหนดวันคืนภายใน 7 วันนับจากวันอนุมัติ
            </p>
          </div>
        </div>
        <Link href="/my-borrows?status=pending" className="btn-secondary btn-sm shrink-0 bg-white/80">
          ดูสถานะคำขอ
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  // 2) กำลังยืมหนังสือเล่มนี้อยู่
  if (localStatus === "borrowed" || localStatus === "overdue") {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-status-blue/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 text-status-blueText">
            <BookMarked className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-status-blueText">คุณกำลังยืมหนังสือเล่มนี้อยู่</p>
            <p className="mt-0.5 text-xs leading-relaxed text-status-blueText/80">
              ตรวจสอบวันครบกำหนดคืนและสถานะค่าปรับได้ที่หน้าการยืมของฉัน
            </p>
          </div>
        </div>
        <Link href="/my-borrows" className="btn-secondary btn-sm shrink-0 bg-white/80">
          ไปที่การยืมของฉัน
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  // 3) หนังสือถูกยืมหมด
  if (availableQty <= 0) {
    return (
      <div>
        <button type="button" disabled className="btn-secondary h-12 w-full cursor-not-allowed px-6 sm:w-auto">
          <BookPlus className="h-4 w-4" aria-hidden="true" />
          ถูกยืมหมดแล้ว
        </button>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          ขณะนี้หนังสือทุกเล่มถูกยืมออกไปแล้ว กรุณากลับมาดูใหม่ภายหลังหรือสอบถามเจ้าหน้าที่ห้องสมุด
        </p>
      </div>
    );
  }

  // 4) ครบโควตาการยืม 3 เล่ม (นับรวมคำขอที่รออนุมัติ)
  if (inUseCount >= MAX_ACTIVE_BORROWS) {
    return (
      <div>
        <button type="button" disabled className="btn-secondary h-12 w-full cursor-not-allowed px-6 sm:w-auto">
          <BookPlus className="h-4 w-4" aria-hidden="true" />
          ครบโควตาการยืม {MAX_ACTIVE_BORROWS} เล่มแล้ว
        </button>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          คุณมีรายการที่กำลังยืมและคำขอรออนุมัติรวม {inUseCount} จาก {MAX_ACTIVE_BORROWS} เล่ม กรุณาคืนหนังสือหรือรอผลอนุมัติก่อนส่งคำขอใหม่{" "}
          <Link href="/my-borrows" className="font-medium text-primary underline underline-offset-2">
            ดูรายการของฉัน
          </Link>
        </p>
      </div>
    );
  }

  // 5) พร้อมให้ส่งคำขอยืม
  return (
    <div>
      <button type="button" onClick={handleRequest} disabled={loading} className="btn-primary h-12 w-full px-6 text-[15px] sm:w-auto">
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            กำลังส่งคำขอยืม...
          </>
        ) : (
          <>
            <BookPlus className="h-4 w-4" aria-hidden="true" />
            ส่งคำขอยืมหนังสือ
          </>
        )}
      </button>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        การส่งคำขอจะใช้โควตาการยืม 1 ใน {MAX_ACTIVE_BORROWS} เล่ม และจะตัดจำนวนหนังสือคงเหลือเมื่อผู้ดูแลระบบอนุมัติเท่านั้น
      </p>
    </div>
  );
}
