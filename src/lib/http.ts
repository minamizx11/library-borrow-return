/**
 * ตัวช่วยเรียก API ฝั่ง Client (ไม่ import โมดูลของ Server)
 * จึงนำเข้าได้อย่างปลอดภัยใน Client Component
 */

export type ApiResult<T = Record<string, unknown>> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; status: number };

/** ดึงข้อความ error จาก Response ของ API อย่างปลอดภัย */
export async function readApiError(
  response: Response,
  fallback = "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

/** ส่ง JSON ไปยัง API และคืนผลลัพธ์ในรูปแบบเดียวกันทุกครั้ง */
export async function sendJson<T = Record<string, unknown>>(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    let data: (T & { error?: string; fieldErrors?: Record<string, string> }) | null = null;
    try {
      data = (await response.json()) as T & { error?: string; fieldErrors?: Record<string, string> };
    } catch {
      data = null;
    }

    if (!response.ok || !data) {
      return {
        ok: false,
        status: response.status,
        error: data?.error || "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
        fieldErrors: data?.fieldErrors,
      };
    }

    return { ok: true, data };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง",
    };
  }
}
