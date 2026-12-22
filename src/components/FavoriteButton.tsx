"use client";

import clsx from "clsx";
import { Bookmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type FavoriteButtonProps = {
  bookId: number;
  initialSaved?: boolean;
  variant?: "icon" | "pill";
  className?: string;
  onToggle?: (saved: boolean) => void;
};

/**
 * ปุ่มบุ๊กมาร์กบันทึกหนังสือ (/api/student/favorites)
 * - ใช้ได้ทั้งบนการ์ดหนังสือ (icon) และหน้ารายละเอียดหนังสือ (pill)
 */
export function FavoriteButton({
  bookId,
  initialSaved = false,
  variant = "icon",
  className,
  onToggle,
}: FavoriteButtonProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;

    const prev = saved;
    setSaved(!prev);
    setBusy(true);

    try {
      const response = await fetch("/api/student/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId }),
      });

      if (!response.ok) {
        setSaved(prev);
        return;
      }

      const data = (await response.json()) as { saved: boolean };
      setSaved(data.saved);
      onToggle?.(data.saved);
      startTransition(() => {
        router.refresh();
      });
    } catch {
      setSaved(prev);
    } finally {
      setBusy(false);
    }
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        aria-pressed={saved}
        aria-label={saved ? "ยกเลิกการบันทึกหนังสือ" : "บันทึกหนังสือ"}
        className={clsx(
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition duration-200 active:scale-95 disabled:opacity-60",
          saved
            ? "border-[#BC904F] bg-[#BC904F]/15 text-[#7C192E] shadow-sm hover:bg-[#BC904F]/25 dark:border-[#BC904F] dark:bg-[#BC904F]/20 dark:text-[#F4DFB4]"
            : "border-line bg-surface text-ink-muted hover:border-[#BC904F]/60 hover:text-[#7C192E] dark:border-walnut/70 dark:bg-espresso dark:hover:text-[#F4DFB4]",
          className
        )}
      >
        <Bookmark
          className={clsx(
            "h-4 w-4 transition-transform duration-200",
            saved ? "scale-110 fill-[#BC904F] text-[#BC904F]" : ""
          )}
          aria-hidden="true"
        />
        {saved ? "บันทึกไว้แล้ว" : "บันทึกหนังสือ"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? "ยกเลิกการบันทึกหนังสือ" : "บันทึกหนังสือ"}
      title={saved ? "ยกเลิกการบันทึก" : "บันทึกหนังสือ"}
      className={clsx(
        "inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-sm backdrop-blur-sm transition duration-200 active:scale-90 disabled:opacity-60",
        saved
          ? "border-[#BC904F] bg-[#7C192E] text-[#F4DFB4] shadow-[0_4px_12px_rgba(124,25,46,0.35)] hover:bg-[#5E0C21]"
          : "border-white/50 bg-white/90 text-[#5B3B23] hover:border-[#BC904F]/70 hover:bg-white hover:text-[#7C192E] dark:border-walnut/70 dark:bg-espresso/85 dark:text-[#E2B86B]",
        className
      )}
    >
      <Bookmark
        className={clsx(
          "h-4 w-4 transition-transform duration-200",
          saved ? "scale-110 fill-[#BC904F] text-[#BC904F]" : ""
        )}
        aria-hidden="true"
      />
    </button>
  );
}
