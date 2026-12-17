import type { ReactNode } from "react";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
};

/** Empty State มาตรฐานเมื่อไม่พบข้อมูล */
export function EmptyState({ icon, title, description, action, compact = false }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 px-5 text-center ${
        compact ? "py-8" : "py-12 sm:py-16"
      }`}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-primary shadow-soft ring-1 ring-line">
        {icon ?? <span className="font-display text-xl font-bold">?</span>}
      </div>
      <h3 className={`mt-4 font-display font-semibold text-ink ${compact ? "text-base" : "text-lg"}`}>{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
