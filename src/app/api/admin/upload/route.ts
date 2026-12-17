import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { errorResponse, handleRouteError } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { validateCoverFile } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ImageKind = { ext: "jpg" | "png" | "webp" | "gif"; mime: string };

/** ตรวจสอบไฟล์จาก magic bytes (ไม่เชื่อนามสกุลหรือ MIME ที่ Client ส่งมาเพียงอย่างเดียว) */
function detectImageKind(buffer: Buffer): ImageKind | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (buffer.length >= 6 && buffer.subarray(0, 4).toString("ascii") === "GIF8") {
    return { ext: "gif", mime: "image/gif" };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

/**
 * POST /api/admin/upload — อัปโหลดรูปปกหนังสือ (เฉพาะผู้ดูแลระบบ)
 * รับ multipart/form-data ในฟิลด์ "file" แล้วบันทึกไว้ที่ public/uploads/covers
 */
export async function POST(request: Request) {
  const auth = await requireApiRole(ROLES.ADMIN);
  if ("response" in auth) return auth.response;

  try {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return errorResponse("ไม่พบไฟล์รูปภาพที่ส่งมา", 400);
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return errorResponse("กรุณาเลือกไฟล์รูปภาพ", 400);
    }

    const validationMessage = validateCoverFile(file);
    if (validationMessage) return errorResponse(validationMessage, 400);

    const buffer = Buffer.from(await file.arrayBuffer());
    const kind = detectImageKind(buffer);
    if (!kind) {
      return errorResponse("ไฟล์ที่เลือกไม่ใช่รูปภาพที่รองรับ (JPG, PNG, WEBP หรือ GIF)", 400);
    }
    if (kind.mime !== file.type) {
      return errorResponse("ชนิดไฟล์ไม่ตรงกับเนื้อหาของรูปภาพ กรุณาเลือกไฟล์ใหม่", 400);
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "covers");
    await mkdir(uploadDir, { recursive: true });

    const filename = `cover-${Date.now()}-${randomUUID().slice(0, 8)}.${kind.ext}`;
    await writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({
      ok: true,
      url: `/uploads/covers/${filename}`,
      message: "อัปโหลดรูปปกสำเร็จ",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
