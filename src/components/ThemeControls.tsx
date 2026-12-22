"use client";

import clsx from "clsx";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type Theme = "dark" | "light";
type AccentTheme = "maroon" | "navy" | "forest";
type Variant = "light" | "sidebar";

interface ThemeControlsProps {
  variant?: Variant;
  /** จัดปุ่มสลับโหมดและปุ่มสีธีมเรียงแนวนอนแถวเดียว (สำหรับ Navbar) */
  inline?: boolean;
  className?: string;
}

const ACCENT_THEMES: Array<{ value: AccentTheme; label: string; color: string }> = [
  { value: "maroon", label: "ธีมเลือดหมูกันตัง", color: "#7B112C" },
  { value: "navy", label: "ธีมกรมท่า", color: "#1B365D" },
  { value: "forest", label: "ธีมเขียวห้องสมุด", color: "#1F513F" },
];

/**
 * คอมโพเนนต์ควบคุมธีมร่วม — สลับ Light/Dark Mode และเลือกสี accent (maroon / navy / forest)
 * - บันทึกลง localStorage คีย์ "kantang-theme" และ "kantang-accent"
 * - ตั้ง/ลบ data-theme บน <html> พร้อม toggle คลาส dark สำหรับ Tailwind dark mode
 * - mounted state ป้องกัน hydration mismatch
 * - variant "light" สำหรับพื้นขาว (LoginForm / StudentNavbar), "sidebar" สำหรับพื้นสีเข้ม (AdminSidebar)
 */
export function ThemeControls({ variant = "light", inline = false, className }: ThemeControlsProps) {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<Theme>("light");
  const [accentTheme, setAccentTheme] = useState<AccentTheme>("maroon");

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("kantang-theme") as Theme | null;
    const initial = saved ?? "light";
    setTheme(initial);
    if (initial === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    const savedAccent = localStorage.getItem("kantang-accent") as AccentTheme | null;
    if (savedAccent) {
      setAccentTheme(savedAccent);
      document.documentElement.setAttribute("data-theme", savedAccent);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("kantang-theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }

  function switchAccentTheme(next: AccentTheme) {
    setAccentTheme(next);
    localStorage.setItem("kantang-accent", next);
    if (next === "maroon") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", next);
    }
  }

  if (!mounted) return null;

  const isDark = theme === "dark";
  const isSidebar = variant === "sidebar";

  const toggleButtonClasses = clsx(
    "inline-flex shrink-0 items-center justify-center rounded-lg transition focus-visible:ring-2 focus-visible:ring-primary/30",
    inline ? "h-9 w-9" : "h-10 w-10",
    isSidebar
      ? "bg-white/10 border border-white/10 text-white hover:bg-white/20"
      : "bg-surface border border-line/70 text-ink hover:bg-primary-soft/70 hover:text-primary"
  );

  const iconClasses = isDark
    ? "h-5 w-5 text-accent"
    : isSidebar
      ? "h-5 w-5 text-white"
      : "h-5 w-5 text-ink-muted";

  const circleBase =
    "h-8 w-8 shrink-0 rounded-full border p-[2px] transition focus-visible:ring-2 focus-visible:ring-primary/30";
  const circleSelected = "ring-2 ring-offset-2 ring-primary";
  const circleUnselected = isSidebar
    ? "border-transparent hover:bg-white/20 hover:scale-105"
    : "border-transparent hover:scale-105";

  return (
    <div
      className={clsx(
        inline ? "flex flex-row items-center gap-2" : "flex flex-col items-end gap-2",
        className
      )}
    >
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"}
        title={isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"}
        className={toggleButtonClasses}
      >
        {isDark ? (
          <Sun className="h-5 w-5 text-accent" strokeWidth={1.75} />
        ) : (
          <Moon className={iconClasses} strokeWidth={1.75} />
        )}
      </button>
      <div
        className={clsx(
          "items-center gap-1.5",
          inline ? "hidden md:flex lg:hidden xl:flex" : "flex items-end"
        )}
      >
        {ACCENT_THEMES.map(({ value, label, color }) => (
          <button
            key={value}
            type="button"
            onClick={() => switchAccentTheme(value)}
            aria-label={label}
            title={label}
            className={clsx(circleBase, accentTheme === value ? circleSelected : circleUnselected)}
          >
            <div className="h-full w-full rounded-full" style={{ backgroundColor: color }} />
          </button>
        ))}
      </div>
    </div>
  );
}
