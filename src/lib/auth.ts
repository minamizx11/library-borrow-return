import type { User } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { ROLES } from "./constants";
import { prisma } from "./prisma";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  verifySessionToken,
  type SessionPayload,
  type SessionRole,
} from "./session";

/** อ่านและตรวจสอบเซสชันจากคุกกี้ (ไม่แตะฐานข้อมูล) */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * ผู้ใช้ปัจจุบันจากฐานข้อมูล (ตรวจ role และสถานะใช้งานจริงทุกครั้ง)
 * คืนค่า null หากไม่มีเซสชัน ผู้ใช้ถูกลบ/ระงับ หรือ role ไม่ตรงกับเซสชัน
 */
export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !user.isActive) return null;
  if (user.role !== session.role) return null;
  return user;
}

/* ---------------------------------- คุกกี้เซสชัน ---------------------------------- */

function isSecureCookieContext(forwardedProto: string | null): boolean {
  if (!forwardedProto) return false;
  return forwardedProto.split(",")[0].trim() === "https";
}

/** สร้างเซสชันและตั้งค่าคุกกี้ HttpOnly (เรียกจาก Route Handler เท่านั้น) */
export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  const headerStore = await headers();
  const store = await cookies();
  store.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(headerStore.get("x-forwarded-proto")),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** ล้างคุกกี้เซสชัน */
export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/* ---------------------------------- API Guards ---------------------------------- */

export type ApiAuthResult = { ok: true; user: User } | { ok: false; response: NextResponse };

/**
 * ตรวจสอบสิทธิ์สำหรับ API Route Handler ฝั่งเซิร์ฟเวอร์ (รูปแบบที่ 1)
 * - ไม่มีเซสชัน → 401
 * - role ไม่ตรง → 403
 */
export async function requireApiUser(role?: SessionRole): Promise<ApiAuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 }),
    };
  }
  if (role && user.role !== role) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            role === ROLES.ADMIN
              ? "คุณไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้ (เฉพาะผู้ดูแลระบบเท่านั้น)"
              : "คุณไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}

export type ApiRoleAuthResult =
  | { ok: true; session: SessionPayload; user: User }
  | { ok: false; response: NextResponse };

/**
 * ตรวจสอบสิทธิ์สำหรับ API Route Handler ฝั่งเซิร์ฟเวอร์ (รูปแบบที่ 2)
 * คืนค่า { session, user } เมื่อผ่าน หรือ { ok: false, response } เมื่อไม่ผ่าน
 */
export async function requireApiRole(role: SessionRole): Promise<ApiRoleAuthResult> {
  const result = await requireApiUser(role);
  if (!result.ok) {
    return { ok: false, response: result.response };
  }
  const session: SessionPayload = {
    userId: result.user.id,
    role: result.user.role as SessionRole,
    name: result.user.fullName,
  };
  return { ok: true, session, user: result.user };
}

/** ตรวจว่า request มาจาก HTTPS หรือไม่ (สำหรับตั้งค่า Secure Cookie) */
export function isSecureRequest(request: Request): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) return forwardedProto.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/* --------------------------------- Page Guards --------------------------------- */

export type StudentPageUser = {
  id: number;
  fullName: string;
  studentId: string;
  department: string | null;
  level: string | null;
};

export type AdminPageUser = {
  id: number;
  fullName: string;
  username: string;
};

/** ตรวจสอบสิทธิ์นักศึกษาสำหรับ Server Component (ไม่ผ่าน → Redirect) */
export async function requireStudentPage(): Promise<StudentPageUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === ROLES.ADMIN) redirect("/admin/dashboard");
  if (user.role !== ROLES.STUDENT || !user.studentId) redirect("/login");

  return {
    id: user.id,
    fullName: user.fullName,
    studentId: user.studentId,
    department: user.department ?? null,
    level: user.level ?? null,
  };
}

/** ตรวจสอบสิทธิ์ผู้ดูแลระบบสำหรับ Server Component (ไม่ผ่าน → Redirect) */
export async function requireAdminPage(): Promise<AdminPageUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?tab=admin");
  if (user.role !== ROLES.ADMIN || !user.username) redirect("/books");

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
  };
}
