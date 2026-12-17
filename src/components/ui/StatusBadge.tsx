import clsx from "clsx";
import { BORROW_STATUS_META, isBorrowStatus } from "@/lib/borrow";

type StatusBadgeProps = {
  status: string;
  className?: string;
  showDot?: boolean;
};

/** Badge แสดงสถานะการยืม–คืน ตามสีมาตรฐานใน ui-ux.md */
export function StatusBadge({ status, className, showDot = true }: StatusBadgeProps) {
  if (!isBorrowStatus(status)) {
    return <span className={clsx("badge bg-status-gray text-status-grayText", className)}>ไม่ทราบสถานะ</span>;
  }
  const meta = BORROW_STATUS_META[status];
  return (
    <span className={clsx("badge", meta.badgeClass, className)}>
      {showDot ? <span className={clsx("h-1.5 w-1.5 rounded-full", meta.dotClass)} aria-hidden="true" /> : null}
      {meta.label}
    </span>
  );
}
