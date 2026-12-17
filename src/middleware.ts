import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/session";

/**
 * Middleware ป้องกันเส้นทางก่อนถึงหน้าเว็บ (ทำงานบน Edge ก่อน Page/Layout เสมอ)
 * - /admin/*        : เฉพาะ role === "admin" เท่านั้น (นักศึกษา/ผู้ไม่ล็อกอินถูก Redirect ออกทันที)
 * - /login          : หากล็อกอินอยู่แล้วให้พาไปหน้าหลักตามสิทธิ์
 * - หน้าฝั่งนักศึกษา : ต้องเข้าสู่ระบบก่อน
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isStudentRoute =
    pathname === "/books" ||
    pathname.startsWith("/books/") ||
    pathname === "/my-borrows" ||
    pathname === "/profile";

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    const [targetPath, targetQuery] = path.split("?");
    url.pathname = targetPath;
    url.search = targetQuery ? `?${targetQuery}` : "";
    return NextResponse.redirect(url);
  };

  // 1) กลุ่มผู้ดูแลระบบ — บล็อกที่ Middleware ก่อนถึง Layout/Page
  if (isAdminRoute) {
    if (!session) {
      return redirectTo(`/login?next=${encodeURIComponent(pathname)}`);
    }
    if (session.role !== "admin") {
      // นักศึกษา/ผู้ใช้ทั่วไปกด URL /admin/* ตรง ๆ → ส่งกลับหน้าคลังหนังสือทันที
      return redirectTo("/books");
    }
    return NextResponse.next();
  }

  // 2) หน้าเข้าสู่ระบบ — ให้หน้า /login ตรวจสอบผู้ใช้กับฐานข้อมูลเองก่อนRedirect
  //    (ห้าม Redirect จาก Middleware ด้วย JWT อย่างเดียว เพราะคุกกี้เก่าที่ผู้ใช้ถูกลบ/ระงับ
  //     จะทำให้เกิด Redirect Loop ระหว่าง /login ↔ หน้าภายในได้)
  if (pathname === "/login") {
    return NextResponse.next();
  }

  // 3) หน้าฝั่งนักศึกษา — ต้องเข้าสู่ระบบ
  if (isStudentRoute) {
    if (!session) {
      return redirectTo(`/login?next=${encodeURIComponent(pathname + search)}`);
    }
    return NextResponse.next();
  }

  // 4) หน้าแรก → แยกตามสิทธิ์
  if (pathname === "/") {
    if (!session) return redirectTo("/login");
    return redirectTo(session.role === "admin" ? "/admin/dashboard" : "/books");
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/books/:path*", "/my-borrows", "/profile", "/admin/:path*"],
};
