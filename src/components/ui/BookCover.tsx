"use client";

import clsx from "clsx";
import { BookCover as CanonicalBookCover } from "@/components/BookCover";

type BookCoverProps = {
  src?: string | null;
  title: string;
  author?: string | null;
  code?: string | null;
  category?: string | null;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

/** ปกรูปหนังสือ พร้อมปกรอง (fallback) สวยงามเมื่อไม่มีรูปหรือโหลดรูปไม่สำเร็จ */
export function BookCover({
  src,
  title,
  author,
  code,
  category,
  className,
  imageClassName,
  priority = false,
}: BookCoverProps) {
  return (
    <CanonicalBookCover
      title={title}
      coverUrl={src}
      author={author}
      code={code}
      category={category}
      compact={false}
      className={clsx(className, priority ? "is-priority-cover" : "")}
    />
  );
}
