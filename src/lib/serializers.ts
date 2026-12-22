import type { Book, BorrowRecord, User } from "@prisma/client";
import { FINE_PER_DAY } from "./constants";
import { calendarDaysBetween } from "./date";

/** DTO ของหนังสือที่ส่งจาก Server Component ไปยัง Client Component */
export type BookDTO = {
  id: number;
  bookCode: string;
  title: string;
  author: string;
  category: string;
  description: string;
  shelfLocation: string;
  publisher: string | null;
  publishedYear: number | null;
  pages: number | null;
  coverUrl: string | null;
  totalQty: number;
  availableQty: number;
  createdAt: Date;
  updatedAt: Date;
};

export function serializeBook(book: Book): BookDTO {
  return {
    id: book.id,
    bookCode: book.bookCode,
    title: book.title,
    author: book.author,
    category: book.category,
    description: book.description,
    shelfLocation: book.shelfLocation,
    publisher: book.publisher,
    publishedYear: book.publishedYear,
    pages: book.pages,
    coverUrl: book.coverUrl,
    totalQty: book.totalQty,
    availableQty: book.availableQty,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}

export type StudentDTO = {
  id: number;
  studentId: string;
  fullName: string;
  department: string | null;
  level: string | null;
  nationalIdMasked: string | null;
  isActive: boolean;
  createdAt: Date;
  borrowCount: number;
  activeCount: number;
};

export type BorrowStudentDTO = {
  id: number;
  fullName: string;
  studentId: string | null;
  department: string | null;
  level: string | null;
};

export type BorrowRecordDTO = {
  id: number;
  status: string;
  borrowDate: Date | null;
  dueDate: Date | null;
  returnedAt: Date | null;
  fineAmount: number;
  fineStatus: string;
  finePaidAt: Date | null;
  fineHandledBy: number | null;
  fineHandlerName?: string | null;
  fineNote: string | null;
  receiptNo: string | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
  overdueDays: number;
  estimatedFine: number;
  student: BorrowStudentDTO;
  book: BookDTO;
  approverName: string | null;
};

type BorrowRecordWithRelations = BorrowRecord & {
  user: User;
  book: Book;
  approver?: User | null;
};

/** แปลงรายการยืม–คืนเป็น DTO พร้อมจำนวนวันเกินกำหนด/ประมาณการค่าปรับ (ไม่รวม national_id) */
export function serializeRecord(record: BorrowRecordWithRelations, now: Date = new Date()): BorrowRecordDTO {
  const overdueDays =
    record.status === "returned"
      ? record.dueDate && record.returnedAt
        ? Math.max(0, calendarDaysBetween(record.returnedAt, record.dueDate))
        : 0
      : record.status === "overdue"
        ? record.dueDate
          ? Math.max(0, calendarDaysBetween(now, record.dueDate))
          : 0
        : 0;
  const estimatedFine = record.status === "overdue" ? overdueDays * FINE_PER_DAY : 0;

  return {
    id: record.id,
    status: record.status,
    borrowDate: record.borrowDate,
    dueDate: record.dueDate,
    returnedAt: record.returnedAt,
    fineAmount: record.fineAmount,
    fineStatus: record.fineStatus,
    finePaidAt: record.finePaidAt,
    fineHandledBy: record.fineHandledBy,
    fineNote: record.fineNote,
    receiptNo: record.receiptNo,
    note: record.note,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    overdueDays,
    estimatedFine,
    student: {
      id: record.user.id,
      fullName: record.user.fullName,
      studentId: record.user.studentId,
      department: record.user.department,
      level: record.user.level,
    },
    book: serializeBook(record.book),
    approverName: record.approver?.fullName ?? null,
  };
}
