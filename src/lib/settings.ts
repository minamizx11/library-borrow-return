import { prisma } from "./prisma";

export type LibrarySettings = {
  id: number;
  maxBorrowBooks: number;
  borrowDays: number;
  finePerDay: number;
  blockOnUnpaidFine: boolean;
  blockOnOverdue: boolean;
  updatedAt: Date;
};

export async function getLibrarySettings(): Promise<LibrarySettings> {
  return prisma.librarySetting.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  });
}
