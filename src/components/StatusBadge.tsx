import { STATUS_META } from "@/lib/constants";

/** ป้ายสถานะการยืม–คืน ตามสีที่กำหนดใน ui-ux.md */
export function StatusBadge({ status, className = "" }: { status: string; className?: string }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    badge: "bg-status-gray text-status-grayText",
    dot: "bg-[#8A7B80]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${meta.badge} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
