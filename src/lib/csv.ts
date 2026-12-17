/**
 * ตัวช่วยอ่าน/เขียนไฟล์ CSV มาตรฐานสำหรับนำเข้ารายชื่อนักศึกษาและส่งออกรายงาน
 * รองรับ BOM ของ Excel, เครื่องหมายคำพูด (quoted fields) และการขึ้นบรรทัดใหม่ภายในเซลล์
 */

/** ลบ BOM แล้วแยกข้อความเป็นตารางแถว/คอลัมน์ */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/** ห่อค่าด้วยเครื่องหมายคำพูดเมื่อจำเป็น */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** สร้างข้อความ CSV พร้อม BOM UTF-8 เพื่อให้ Microsoft Excel อ่านภาษาไทยได้ถูกต้อง */
export function buildCsv(rows: unknown[][]): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
