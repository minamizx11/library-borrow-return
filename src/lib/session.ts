import { SignJWT, jwtVerify } from "jose";

/**
 * ตัวช่วยสร้าง/ตรวจสอบเซสชัน (JWT ใน HttpOnly Cookie)
 * ไฟล์นี้ไม่พึ่งพา next/headers จึงใช้ได้ทั้งใน Middleware (Edge) และ Route Handler (Node)
 */

export const SESSION_COOKIE = "kantang_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 ชั่วโมง

export type SessionRole = "student" | "admin";

export type SessionPayload = {
  userId: number;
  role: SessionRole;
  name: string;
};

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "kantang-library-development-secret-please-change";
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string | null | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ["HS256"] });
    const userId = Number(payload.sub);
    const role = payload.role;
    const name = typeof payload.name === "string" ? payload.name : "";
    if (!Number.isInteger(userId) || userId <= 0) return null;
    if (role !== "student" && role !== "admin") return null;
    return { userId, role, name };
  } catch {
    return null;
  }
}
