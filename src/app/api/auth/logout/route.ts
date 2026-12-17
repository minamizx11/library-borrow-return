import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/** POST /api/auth/logout — ล้างคุกกี้เซสชันและออกจากระบบ */
export async function POST() {
  const response = NextResponse.json({ ok: true, message: "ออกจากระบบเรียบร้อยแล้ว" });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
