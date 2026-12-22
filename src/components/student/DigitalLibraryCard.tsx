"use client";

import { BookOpen, Check, Copy, Printer, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useToast } from "@/components/Toast";
import { COLLEGE_NAME, COLLEGE_NAME_EN } from "@/lib/constants";

type DigitalLibraryCardProps = {
  fullName: string;
  studentId: string;
  level: string | null;
  department: string | null;
  maskedNationalId: string;
};

type CardVisualProps = {
  fullName: string;
  studentId: string;
  level: string | null;
  department: string | null;
  maskedNationalId: string;
  qrDataUrl: string;
};

/**
 * ตัวบัตรสมาชิกห้องสมุดดิจิทัล (ใช้ทั้งบนหน้าจอและโหมดพิมพ์)
 * สีพื้นหลังเป็นโทนเลือดหมู #7C192E → วอลนัท #5B3B23 พร้อมกรอบ/ตัวอักษรทองโบราณ #BC904F
 * จึงคมชัดเท่ากันทั้ง Light และ Dark Mode และไม่ถูก override โดยคลาส bg-white ของโหมดมืด
 */
function CardVisual({
  fullName,
  studentId,
  level,
  department,
  maskedNationalId,
  qrDataUrl,
}: CardVisualProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-[#BC904F] bg-gradient-to-br from-[#7C192E] via-[#6B2A2B] to-[#5B3B23] p-1.5 text-[#F8F1E7] shadow-[0_16px_38px_rgba(31,23,25,0.3)]">
      {/* ชั้นใน: เส้นทองคู่ + ลายเส้นโค้งจาง ๆ แบบบัตร Premium */}
      <div className="relative overflow-hidden rounded-xl border border-[#BC904F]/55 px-5 py-5 sm:px-7 sm:py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.09]"
          style={{
            backgroundImage:
              "repeating-radial-gradient(circle at 18% 12%, transparent 0 10px, #E6C992 10px 11px), repeating-radial-gradient(circle at 88% 92%, transparent 0 12px, #E6C992 12px 13px)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#BC904F]/25 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-black/30 blur-2xl"
        />

        {/* มุมทองตกแต่ง 4 มุม */}
        <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 h-5 w-5 border-l-2 border-t-2 border-[#BC904F]/80" />
        <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 h-5 w-5 border-r-2 border-t-2 border-[#BC904F]/80" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 border-b-2 border-l-2 border-[#BC904F]/80" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 border-b-2 border-r-2 border-[#BC904F]/80" />

        {/* แถบหัวบัตร */}
        <div className="relative flex items-start justify-between gap-3 border-b border-[#BC904F]/45 pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#BC904F]/80 bg-black/25 text-[#E6C992] shadow-[inset_0_0_10px_rgba(188,144,79,0.25)]">
              <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase leading-normal tracking-[0.16em] text-[#E6C992]/90">
                Digital Library Card
              </p>
              <h2 className="font-display text-[17px] font-bold leading-snug text-white sm:text-lg">
                บัตรสมาชิกห้องสมุด
              </h2>
              <p className="text-[12px] font-semibold leading-normal text-[#E6C992]">
                {COLLEGE_NAME}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-[#BC904F]/70 bg-black/25 px-3 py-1 text-[11px] font-semibold leading-normal text-[#E6C992]">
            {level ?? "นักศึกษา"}
          </span>
        </div>

        {/* เนื้อหาบัตร + QR Code */}
        <div className="relative mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="text-[11px] font-medium leading-relaxed text-[#E6C992]/90">ชื่อ–นามสกุล</p>
              <p className="mt-0.5 break-words font-display text-xl font-bold leading-[1.5] text-white sm:text-2xl">
                {fullName}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 min-[420px]:grid-cols-2">
              <div>
                <p className="text-[11px] font-medium leading-relaxed text-[#E6C992]/90">รหัสนักศึกษา</p>
                <p className="mt-0.5 font-mono text-[17px] font-bold leading-normal tracking-[0.1em] text-[#F6E3B6] tabular-nums">
                  {studentId}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium leading-relaxed text-[#E6C992]/90">เลขบัตรประชาชน (ปกปิด)</p>
                <p className="mt-0.5 font-mono text-sm font-semibold leading-normal tracking-wide text-white/90 tabular-nums">
                  {maskedNationalId}
                </p>
              </div>
              <div className="min-[420px]:col-span-2">
                <p className="text-[11px] font-medium leading-relaxed text-[#E6C992]/90">แผนกวิชา</p>
                <p className="mt-0.5 break-words text-sm font-semibold leading-relaxed text-white/95">
                  {department ?? "-"}
                </p>
              </div>
            </div>
          </div>

          {/* QR Code สำหรับเจ้าหน้าที่สแกนยืม–คืน (พื้นขาวคงที่ทั้ง Light/Dark) */}
          <div
            className="flex shrink-0 flex-col items-center self-center rounded-xl border border-[#BC904F]/70 p-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.28)]"
            style={{ backgroundColor: "#FFFFFF" }}
          >
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR Code รหัสนักศึกษา ${studentId}`}
                width={128}
                height={128}
                className="h-28 w-28 sm:h-32 sm:w-32"
              />
            ) : (
              <div
                className="flex h-28 w-28 items-center justify-center rounded-md text-[11px] font-medium sm:h-32 sm:w-32"
                style={{ backgroundColor: "#FFFFFF", color: "#5B3B23" }}
              >
                กำลังสร้าง QR...
              </div>
            )}
            <span
              className="mt-1.5 font-mono text-[10px] font-bold leading-normal tracking-[0.12em] tabular-nums"
              style={{ color: "#1F1719" }}
            >
              {studentId}
            </span>
            <span
              className="text-[9px] font-semibold uppercase leading-normal tracking-[0.14em]"
              style={{ color: "#7C192E" }}
            >
              Scan to borrow
            </span>
          </div>
        </div>

        {/* ท้ายบัตร */}
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#BC904F]/35 pt-3">
          <span className="inline-flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-[#E6C992]/95">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            แสดง QR Code นี้ให้เจ้าหน้าที่สแกนเพื่อยืม–คืนหนังสือ
          </span>
          <span className="text-[9px] font-semibold uppercase leading-relaxed tracking-[0.12em] text-[#E6C992]/70">
            {COLLEGE_NAME_EN}
          </span>
        </div>
      </div>
    </div>
  );
}

export function DigitalLibraryCard({
  fullName,
  studentId,
  level,
  department,
  maskedNationalId,
}: DigitalLibraryCardProps) {
  const { success, error } = useToast();
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrError, setQrError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    setQrError(false);
    // เข้ารหัสรหัสนักศึกษา (10 หลัก) โดยตรง เพื่อให้เครื่องสแกน/กล้องมือถืออ่านค่าแล้วนำไปค้นหาได้ทันที
    QRCode.toDataURL(studentId, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 256,
      color: {
        dark: "#1F1719",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(studentId);
      } else {
        // fallback สำหรับเบราว์เซอร์ที่ไม่อนุญาต Clipboard API
        const textarea = document.createElement("textarea");
        textarea.value = studentId;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!ok) throw new Error("copy failed");
      }
      setCopied(true);
      success("คัดลอกรหัสนักศึกษาแล้ว");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      error("ไม่สามารถคัดลอกรหัสนักศึกษาได้ กรุณาคัดลอกจากตัวบัตรโดยตรง");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const cardProps: CardVisualProps = {
    fullName,
    studentId,
    level,
    department,
    maskedNationalId,
    qrDataUrl,
  };

  return (
    <section aria-label="บัตรสมาชิกห้องสมุดดิจิทัล" className="space-y-3">
      {/* บัตรบนหน้าจอ (ซ่อนตอนพิมพ์ เพราะใช้สำเนาสำหรับพิมพ์ที่ portal ไว้ที่ body) */}
      <div className="no-print">
        <CardVisual {...cardProps} />
        {qrError ? (
          <p className="mt-2 text-xs font-medium leading-relaxed text-status-redText">
            ไม่สามารถสร้าง QR Code ได้ กรุณารีเฟรชหน้านี้หรือแจ้งเจ้าหน้าที่ห้องสมุด
          </p>
        ) : null}
      </div>

      {/* สำเนาสำหรับพิมพ์ — อยู่ที่ body โดยตรง ทำให้ @media print แสดงเฉพาะบัตรได้คมชัดและไม่เกิดหน้ากระดาษว่าง */}
      {mounted
        ? createPortal(
            <div id="digital-library-card" className="print-only-card">
              <CardVisual {...cardProps} />
            </div>,
            document.body,
          )
        : null}

      {/* ปุ่มจัดการบัตร */}
      <div className="no-print flex flex-col gap-2.5 min-[400px]:flex-row min-[400px]:flex-wrap">
        <button
          type="button"
          onClick={handlePrint}
          className="btn-primary min-h-11 px-4 py-2.5"
        >
          <Printer className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          บันทึก/พิมพ์บัตรสมาชิก
        </button>

        <button
          type="button"
          onClick={handleCopy}
          aria-live="polite"
          className="btn-outline min-h-11 px-4 py-2.5"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 shrink-0 text-status-greenText" strokeWidth={2} aria-hidden="true" />
              คัดลอกแล้ว
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              คัดลอกรหัสนักศึกษา
            </>
          )}
        </button>
      </div>

      <p className="no-print flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        QR Code เข้ารหัสเฉพาะรหัสนักศึกษา (ไม่รวมเลขบัตรประชาชน) และปุ่มพิมพ์รองรับการบันทึกเป็น PDF
        โดยแสดงเฉพาะตัวบัตรบนกระดาษ
      </p>
    </section>
  );
}
