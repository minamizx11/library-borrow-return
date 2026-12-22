"use client";

import clsx from "clsx";
import { useState } from "react";

type BookCoverProps = {
  title: string;
  coverUrl?: string | null;
  compact?: boolean;
  variant?: "default" | "compact";
  className?: string;
  author?: string | null;
  code?: string | null;
  category?: string | null;
  status?: "ว่าง" | "ถูกยืมหมด" | "หมด";
};

/**
 * ปกรูป 3:4 ของหนังสือ — แสดงรูปจาก cover_url หรือปกรูปแบบสร้างอัตโนมัติหากไม่มี/โหลดไม่สำเร็จ
 */
export function BookCover({
  title,
  coverUrl,
  compact = false,
  variant,
  className,
  author,
  code,
  category,
  status,
}: BookCoverProps) {
  const [failed, setFailed] = useState(false);
  const resolvedCompact = variant === "compact" || compact;

  const isUploadedCover = Boolean(coverUrl) && !coverUrl?.startsWith("/covers/");

  if (resolvedCompact) {
    const compactTone = category?.includes("ช่าง")
      ? "from-[#4A2A20] via-[#6D3A2D] to-[#35201B]"
      : category?.includes("บัญชี") || category?.includes("การตลาด")
        ? "from-[#4A0819] via-[#681426] to-[#300610]"
        : category?.includes("ความรู้")
          ? "from-[#3E3A38] via-[#625B57] to-[#2D2927]"
          : "from-[#5A0B20] via-[#7C192E] to-[#3A0715]";

    return (
      <div className={clsx("relative h-[calc(100%-3px)] w-[calc(100%-5px)]", className)}>
        <div aria-hidden="true" className="absolute -bottom-0.5 -right-1 top-1 w-1.5 rounded-r-md border-l border-[#420915]/40 bg-[#7C192E] shadow-[2px_3px_5px_rgba(68,16,29,0.16)]" />
        <div
          className={clsx(
            "absolute inset-0 overflow-hidden rounded-l-[3px] rounded-r-[2px] bg-gradient-to-br text-white shadow-[0_5px_10px_rgba(68,16,29,0.22)]",
            compactTone
          )}
        >
        <div aria-hidden="true" className="absolute inset-y-0 right-0 w-1.5 border-l border-[#5A3A22]/30 bg-[#F5EDE1] shadow-[-1px_0_2px_rgba(68,16,29,0.12)]" />
        <div aria-hidden="true" className="absolute inset-y-1 right-1.5 w-px bg-[repeating-linear-gradient(to_bottom,#C4B29B_0,#C4B29B_1px,transparent_1px,transparent_4px)] opacity-50" />
        <div aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-2.5 bg-gradient-to-r from-black/45 via-black/15 to-white/10" />
        <div aria-hidden="true" className="absolute bottom-0 left-[9px] top-0 w-px bg-white/20" />
        <div aria-hidden="true" className="absolute bottom-1.5 left-1.5 right-[8px] top-1.5 rounded-l-[2px] rounded-r-sm border border-[#C59B43]/55" />
        <div className="absolute bottom-2.5 left-3.5 right-2.5 flex items-end justify-end">
          {code ? <span className="max-w-[34px] truncate text-[7px] font-semibold tabular-nums text-[#E0C277]">{code}</span> : null}
        </div>
        </div>
      </div>
    );
  }

  if (isUploadedCover && !failed) {
    return (
      <div className={clsx("relative h-[calc(100%-4px)] w-[calc(100%-6px)] overflow-hidden rounded-l-[4px] rounded-r-lg bg-primary-deep shadow-lg", className)}>
        <div aria-hidden="true" className="absolute inset-y-0 -right-1.5 w-1.5 border-l border-[#5A3A22]/30 bg-[#F5EDE1]" />
        <div aria-hidden="true" className="absolute bottom-0 left-0 top-0 z-10 w-3.5 bg-gradient-to-r from-black/35 via-black/10 to-transparent" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl ?? ""}
          alt={`ปกหนังสือ ${title}`}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
        {status ? (
          <span
            className={clsx(
              "absolute right-2.5 top-2.5 rounded-full px-2.5 py-1 text-[10px] font-semibold leading-none shadow-soft backdrop-blur-sm",
              status === "ว่าง"
                ? "border border-white/30 bg-[#77897F] text-white shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
                : "border border-white/30 bg-[#991B1B]/95 text-white shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
            )}
          >
            {status}
          </span>
        ) : null}
      </div>
    );
  }

  const titleSize = compact ? "text-[11px] sm:text-xs" : "text-[15px] sm:text-lg";
  const authorSize = compact ? "text-[9px]" : "text-[11px]";
  const tone = category?.includes("ช่าง")
    ? "from-[#4A2A20] via-[#6D3A2D] to-[#35201B]"
    : category?.includes("บัญชี") || category?.includes("การตลาด")
      ? "from-[#4A0819] via-[#681426] to-[#300610]"
      : category?.includes("ความรู้")
        ? "from-[#3E3A38] via-[#625B57] to-[#2D2927]"
        : "from-[#5A0B20] via-[#7C192E] to-[#3A0715]";

  return (
    <div className={clsx("relative h-[calc(100%-5px)] w-[calc(100%-7px)]", className)}>
      <div aria-hidden="true" className="absolute -bottom-0.5 -right-1.5 top-1.5 w-2.5 rounded-r-xl border-l border-[#420915]/40 bg-[#7C192E] shadow-[3px_4px_8px_rgba(68,16,29,0.18)]" />
      <div
        className={clsx(
          "absolute inset-0 overflow-hidden rounded-l-[4px] rounded-r-lg bg-gradient-to-br text-white shadow-[0_12px_24px_rgba(58,7,21,0.22)] transition-transform duration-300 group-hover:-translate-y-1",
          tone
        )}
      >
        <div aria-hidden="true" className="absolute bottom-0 right-0 top-0 w-2 border-l border-[#5A3A22]/30 bg-[#F5EDE1] shadow-[-2px_0_4px_rgba(68,16,29,0.12)]" />
        <div aria-hidden="true" className="absolute bottom-1 right-1.5 top-1 w-px bg-[repeating-linear-gradient(to_bottom,#C4B29B_0,#C4B29B_1px,transparent_1px,transparent_4px)] opacity-60" />
        <div aria-hidden="true" className="absolute inset-0 bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.018)_0,rgba(255,255,255,0.018)_1px,transparent_1px,transparent_4px),repeating-linear-gradient(-45deg,rgba(42,8,18,0.018)_0,rgba(42,8,18,0.018)_1px,transparent_1px,transparent_5px)]" />
        <div aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-3.5 bg-gradient-to-r from-black/45 via-black/15 to-white/10" />
        <div aria-hidden="true" className="absolute bottom-0 left-[13px] top-0 w-px bg-white/20" />
        <div aria-hidden="true" className="absolute bottom-2 left-2 right-[9px] top-2 rounded-l-[2px] rounded-r-lg border border-[#C59B43]/60" />

        {status ? (
          <span
            className={clsx(
              "absolute right-3 top-3 z-10 rounded-full px-2.5 py-1 text-[9px] font-semibold leading-none backdrop-blur-sm",
              status === "ว่าง"
                ? "border border-white/30 bg-[#77897F] text-white shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
                : "border border-white/30 bg-[#991B1B]/95 text-white shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
            )}
          >
            {status}
          </span>
        ) : null}

      <div className="relative flex h-full flex-col px-[20px] pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
        <p className="pr-12 text-[8px] font-semibold leading-tight tracking-[0.18em] text-[#E0C277] sm:text-[9px]">
          KANTANG LIBRARY
        </p>

        <div className="flex min-h-0 flex-1 items-center justify-center py-3">
          <div className="w-full">
            <div className="mx-auto mb-2.5 h-px w-10 bg-[#C59B43]/70" />
            <h3 className={clsx("break-words line-clamp-3 text-center font-display font-bold leading-snug text-white", titleSize)}>
              {title}
            </h3>
          </div>
        </div>

        <div className="flex min-w-0 items-end justify-between gap-3 border-t border-[#C59B43]/35 pt-2">
          <p className={clsx("min-w-0 max-w-[68%] break-words leading-snug text-white/80", authorSize)}>
            {author || "ผู้แต่งไม่ระบุ"}
          </p>
          {code ? (
            <span className={clsx("shrink-0 tabular-nums text-[#E0C277]", compact ? "text-[8px]" : "text-[10px]")}>
              {code}
            </span>
          ) : null}
        </div>
      </div>
    </div>
    </div>
  );
}
