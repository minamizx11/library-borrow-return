/** ข้อผิดพลาดทางธุรกิจที่มีข้อความภาษาไทยและ HTTP status กำกับ */
export class AppError extends Error {
  readonly status: number;

  /**
   * รองรับทั้งรูปแบบเดิม `new AppError(status, message)` และรูปแบบใหม่ `new AppError(message, status)`
   * เพื่อให้ทุกเส้นทาง API ใช้คลาสเดียวกันได้อย่างปลอดภัย
   */
  constructor(first: number | string, second?: number | string) {
    if (typeof first === "number") {
      super(typeof second === "string" && second.length > 0 ? second : "เกิดข้อผิดพลาด");
      this.status = first;
    } else {
      super(first);
      this.status = typeof second === "number" ? second : 500;
    }
    this.name = "AppError";
  }
}
