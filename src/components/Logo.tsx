import clsx from "clsx";
import { BookOpen } from "lucide-react";

type LogoProps = {
  light?: boolean;
  compact?: boolean;
  subtitle?: string;
};

/** ตราสัญลักษณ์ระบบ — โทนสีเลือดหมูคู่ทองสถาบัน */
export function Logo({ light = false, compact = false, subtitle = "วิทยาลัยการอาชีพกันตัง" }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-maroon ring-2 ring-accent/70">
        <BookOpen className="h-5 w-5 text-accent" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className={clsx("font-display text-[15px] font-bold", light ? "text-white" : "text-primary")}>
          ห้องสมุด วก.กันตัง
        </span>
        {!compact ? (
          <span className={clsx("text-[11px] font-medium", light ? "text-white/70" : "text-ink-muted")}>
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
