"use client";

import { ArrowDownToLine, ArrowUpFromLine, BarChart3 } from "lucide-react";
import { useState } from "react";
import { formatNumber } from "@/lib/date";

export type TrendDay = {
  key: string;
  weekday: string;
  dateLabel: string;
  fullLabel: string;
  borrows: number;
  returns: number;
};

const BORROW_COLOR = "#7B112C"; // สีเลือดหมู — ยอดยืมหนังสือ
const RETURN_COLOR = "#C59B27"; // สีทองสถาบัน — ยอดคืนหนังสือ

/**
 * กราฟแท่งเปรียบเทียบยอดยืม–คืนหนังสือรอบ 7 วัน (Grouped Bar Chart)
 * ใช้ CSS + SVG ล้วน ไม่พึ่งไลบรารีกราฟภายนอก — รองรับ Light / Dark Mode และ Tooltip ตอนชี้แท่ง
 */
export function BorrowTrendChart({ days }: { days: TrendDay[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const maxValue = Math.max(1, ...days.map((day) => Math.max(day.borrows, day.returns)));
  const totalBorrows = days.reduce((sum, day) => sum + day.borrows, 0);
  const totalReturns = days.reduce((sum, day) => sum + day.returns, 0);
  // ปัดสเกลแกนตั้งขึ้นเป็นจำนวนเต็มที่อ่านง่าย
  const scaleMax = maxValue <= 4 ? 4 : Math.ceil(maxValue / 2) * 2;
  const gridLines = [scaleMax, Math.round((scaleMax * 2) / 3), Math.round(scaleMax / 3), 0];
  const rangeLabel = days.length > 0 ? `${days[0].dateLabel} – ${days[days.length - 1].dateLabel}` : "";

  return (
    <section className="card overflow-hidden" aria-label="กราฟสถิติการยืม–คืนรอบ 7 วัน">
      <div className="flex flex-col gap-3 border-b border-line/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-ink">สถิติการยืม–คืนรอบ 7 วัน</h2>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            ข้อมูลจริงจากฐานข้อมูล ช่วงวันที่ {rangeLabel} (นับตามวันที่อนุมัติยืมและวันที่รับคืน)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-muted">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: BORROW_COLOR }} aria-hidden="true" />
            ยืมหนังสือ
            <span className="font-display font-bold tabular-nums text-ink">{formatNumber(totalBorrows)}</span>
            <span className="text-ink-faint">เล่ม</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-muted">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: RETURN_COLOR }} aria-hidden="true" />
            คืนหนังสือ
            <span className="font-display font-bold tabular-nums text-ink">{formatNumber(totalReturns)}</span>
            <span className="text-ink-faint">เล่ม</span>
          </span>
        </div>
      </div>

      <div className="px-4 pb-4 pt-5 sm:px-6 sm:pb-5">
        <div className="flex gap-2 sm:gap-3">
          {/* แกนตั้ง */}
          <div
            className="flex w-7 shrink-0 flex-col justify-between pb-9 text-right text-[10px] tabular-nums text-ink-faint sm:w-8 sm:text-[11px]"
            aria-hidden="true"
          >
            {gridLines.map((value, index) => (
              <span key={`${value}-${index}`} className="leading-none">
                {value}
              </span>
            ))}
          </div>

          {/* พื้นที่กราฟ */}
          <div className="relative min-w-0 flex-1">
            {/* เส้นกริดแนวนอน */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 flex h-[168px] flex-col justify-between sm:h-[208px]"
              aria-hidden="true"
            >
              {gridLines.map((value, index) => (
                <div
                  key={`${value}-${index}`}
                  className={
                    index === gridLines.length - 1
                      ? "border-t border-line"
                      : "border-t border-dashed border-line/70"
                  }
                />
              ))}
            </div>

            <div className="relative flex h-[168px] items-end sm:h-[208px]">
              {days.map((day, index) => {
                const borrowHeight = day.borrows > 0 ? Math.max(5, Math.round((day.borrows / scaleMax) * 100)) : 0;
                const returnHeight = day.returns > 0 ? Math.max(5, Math.round((day.returns / scaleMax) * 100)) : 0;
                const active = hovered === index;
                return (
                  <div
                    key={day.key}
                    className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-1 sm:gap-2"
                    onMouseEnter={() => setHovered(index)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {/* Tooltip */}
                    <div
                      role="tooltip"
                      className={`pointer-events-none absolute bottom-full z-20 mb-2 whitespace-nowrap rounded-lg bg-[#1F1719] px-3 py-2 text-[11px] leading-relaxed text-white shadow-lift transition-all duration-200 ${
                        index === 0
                          ? "left-0"
                          : index === days.length - 1
                            ? "right-0"
                            : "left-1/2 -translate-x-1/2"
                      } ${active ? "visible translate-y-0 opacity-100" : "invisible translate-y-1 opacity-0"}`}
                    >
                      <p className="font-semibold">{day.fullLabel}</p>
                      <p className="mt-0.5 flex items-center gap-2 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: BORROW_COLOR }}
                            aria-hidden="true"
                          />
                          ยืม {formatNumber(day.borrows)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: RETURN_COLOR }}
                            aria-hidden="true"
                          />
                          คืน {formatNumber(day.returns)}
                        </span>
                      </p>
                    </div>

                    {/* แท่งยืมหนังสือ (สีเลือดหมู) */}
                    <div className="relative flex h-full w-3.5 items-end sm:w-5">
                      {day.borrows > 0 ? (
                        <div
                          className="relative w-full rounded-t-md transition-all duration-200 group-hover:brightness-125 motion-reduce:transition-none"
                          style={{
                            height: `${borrowHeight}%`,
                            backgroundColor: BORROW_COLOR,
                            boxShadow: active ? "0 0 0 2px rgba(197,155,39,0.45)" : undefined,
                          }}
                        >
                          <span className="absolute -top-4 left-1/2 hidden -translate-x-1/2 text-[10px] font-semibold tabular-nums text-ink sm:block">
                            {day.borrows}
                          </span>
                        </div>
                      ) : (
                        <div className="h-[3px] w-full rounded-full bg-line" aria-hidden="true" />
                      )}
                    </div>

                    {/* แท่งคืนหนังสือ (สีทอง) */}
                    <div className="relative flex h-full w-3.5 items-end sm:w-5">
                      {day.returns > 0 ? (
                        <div
                          className="relative w-full rounded-t-md transition-all duration-200 group-hover:brightness-110 motion-reduce:transition-none"
                          style={{
                            height: `${returnHeight}%`,
                            backgroundColor: RETURN_COLOR,
                            boxShadow: active ? "0 0 0 2px rgba(123,17,44,0.35)" : undefined,
                          }}
                        >
                          <span className="absolute -top-4 left-1/2 hidden -translate-x-1/2 text-[10px] font-semibold tabular-nums text-ink sm:block">
                            {day.returns}
                          </span>
                        </div>
                      ) : (
                        <div className="h-[3px] w-full rounded-full bg-line" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ป้ายแกนนอน */}
            <div className="mt-1.5 flex border-t border-transparent" aria-hidden="true">
              {days.map((day, index) => {
                const isToday = index === days.length - 1;
                return (
                  <div
                    key={day.key}
                    className={`min-w-0 flex-1 text-center leading-tight ${
                      hovered === index ? "text-ink" : "text-ink-muted"
                    }`}
                  >
                    <p className="truncate text-[11px] font-semibold">{day.weekday}</p>
                    <p className={`truncate text-[10px] tabular-nums ${isToday ? "font-semibold text-primary" : "text-ink-faint"}`}>
                      {isToday ? "วันนี้" : day.dateLabel}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* สรุปสั้น ๆ ใต้กราฟ */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-line/70 pt-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-lg bg-primary-soft/70 px-3.5 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
              <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-ink-muted">ยอดยืมหนังสือรวม 7 วัน</p>
              <p className="font-display text-lg font-bold leading-tight tabular-nums text-ink">
                {formatNumber(totalBorrows)} <span className="text-xs font-medium text-ink-muted">เล่ม</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg bg-accent-soft/80 px-3.5 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-[#2A1C02]">
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-ink-muted">ยอดคืนหนังสือรวม 7 วัน</p>
              <p className="font-display text-lg font-bold leading-tight tabular-nums text-ink">
                {formatNumber(totalReturns)} <span className="text-xs font-medium text-ink-muted">เล่ม</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
