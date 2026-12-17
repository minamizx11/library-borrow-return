// สคริปต์สร้างภาพปกหนังสือตัวอย่าง (SVG) ลงใน public/covers
// วิธีรัน: node scripts/generate-covers.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "public", "covers");
mkdirSync(outDir, { recursive: true });

const themes = [
  { from: "#8A1634", to: "#4B0A1B", fg: "#FFF7EE", accent: "#E9C46A", soft: "rgba(255,247,238,0.16)" },
  { from: "#D2A83A", to: "#A27C1B", fg: "#2A1B08", accent: "#7B112C", soft: "rgba(42,27,8,0.14)" },
  { from: "#22335C", to: "#131E3A", fg: "#F8F2E7", accent: "#E9C46A", soft: "rgba(248,242,231,0.14)" },
  { from: "#245646", to: "#123328", fg: "#F5F2E5", accent: "#E7BC68", soft: "rgba(245,242,229,0.14)" },
  { from: "#9A4334", to: "#66271F", fg: "#FFF6EC", accent: "#F2CF8D", soft: "rgba(255,246,236,0.15)" },
  { from: "#F5ECDD", to: "#E7D8BB", fg: "#3B1A20", accent: "#7B112C", soft: "rgba(123,17,44,0.12)" },
  { from: "#432735", to: "#27151F", fg: "#F9EFEA", accent: "#DDAA4B", soft: "rgba(249,239,234,0.13)" },
];

const books = [
  { code: "BK-001", category: "คอมพิวเตอร์และดิจิทัล", lines: ["พื้นฐานการเขียน", "โปรแกรมภาษา", "ไพธอน"], author: "กิตติพงษ์ รักเรียน", theme: 0, pattern: 0 },
  { code: "BK-002", category: "คอมพิวเตอร์และดิจิทัล", lines: ["ออกแบบฐานข้อมูล", "และภาษา SQL"], author: "ดร.สุปราณี วงศ์ทอง", theme: 1, pattern: 1 },
  { code: "BK-003", category: "คอมพิวเตอร์และดิจิทัล", lines: ["พัฒนาเว็บ", "แอปพลิเคชันสมัยใหม่", "ด้วย Next.js"], author: "ณัฐพล มีสุข", theme: 2, pattern: 2 },
  { code: "BK-004", category: "ช่างอุตสาหกรรม", lines: ["งานไฟฟ้าและ", "อิเล็กทรอนิกส์", "เบื้องต้น"], author: "สมชาย ใจดี", theme: 4, pattern: 4 },
  { code: "BK-005", category: "ช่างอุตสาหกรรม", lines: ["เขียนแบบเทคนิค", "และงานโรงงาน"], author: "วุฒิชัย พงษ์ทอง", theme: 6, pattern: 6 },
  { code: "BK-006", category: "ช่างอุตสาหกรรม", lines: ["ระบบไฮดรอลิก", "และนิวแมติกส์", "ในงานอุตสาหกรรม"], author: "เอกชัย มั่นคง", theme: 3, pattern: 3 },
  { code: "BK-007", category: "บัญชีและการตลาด", lines: ["หลักการบัญชี", "เบื้องต้น"], author: "ผศ.วันดี ศรีสุข", theme: 1, pattern: 5 },
  { code: "BK-008", category: "บัญชีและการตลาด", lines: ["การตลาดดิจิทัล", "สำหรับผู้ประกอบการ", "รุ่นใหม่"], author: "ปวีณา ชัยมงคล", theme: 0, pattern: 2 },
  { code: "BK-009", category: "บัญชีและการตลาด", lines: ["การจัดการ", "ทรัพยากรมนุษย์", "เชิงกลยุทธ์"], author: "รศ.ดร.อนุชา ธีรวงศ์", theme: 5, pattern: 0 },
  { code: "BK-010", category: "ความรู้ทั่วไป", lines: ["ประวัติศาสตร์ไทย", "ในกระแสโลก"], author: "ดร.ปรีชา ศิลปบรรเลง", theme: 2, pattern: 4 },
  { code: "BK-011", category: "ความรู้ทั่วไป", lines: ["ศิลปะการพูด", "และการสื่อสาร", "ในที่สาธารณะ"], author: "จิราพร สุวรรณดี", theme: 4, pattern: 1 },
  { code: "BK-012", category: "ความรู้ทั่วไป", lines: ["จิตวิทยาเชิงบวก", "สำหรับวัยรุ่น"], author: "นพ.ธาวิน เอื้ออาทร", theme: 3, pattern: 5 },
  { code: "BK-013", category: "ความรู้ทั่วไป", lines: ["เงาใต้ต้นสมอ"], author: "ลลิล ปัญญาวรรณ", theme: 6, pattern: 3 },
  { code: "BK-014", category: "คอมพิวเตอร์และดิจิทัล", lines: ["ความมั่นคง", "ปลอดภัยไซเบอร์", "เบื้องต้น"], author: "ธีรภัทร์ รักษ์ระบบ", theme: 5, pattern: 6 },
];

function decoration(pattern, c) {
  switch (pattern) {
    case 0:
      return `
        <path d="M330 800V320c0-110 82-192 192-192h78v150h-66c-48 0-78 30-78 78v444z" fill="${c.soft}"/>
        <circle cx="96" cy="640" r="12" fill="${c.accent}"/>
        <rect x="70" y="190" width="64" height="6" rx="3" fill="${c.accent}"/>`;
    case 1:
      return `
        <circle cx="470" cy="640" r="190" fill="none" stroke="${c.soft}" stroke-width="46"/>
        <circle cx="470" cy="640" r="98" fill="none" stroke="${c.accent}" stroke-width="10" opacity="0.7"/>
        <circle cx="118" cy="170" r="22" fill="${c.accent}"/>
        <rect x="70" y="142" width="90" height="6" rx="3" fill="${c.accent}"/>`;
    case 2:
      return `
        <path d="M420 0h180v330L330 790V520z" fill="${c.soft}"/>
        <path d="M520 0h80v260L340 740" fill="none" stroke="${c.accent}" stroke-width="5" opacity="0.75"/>
        <circle cx="118" cy="650" r="26" fill="none" stroke="${c.accent}" stroke-width="8"/>
        <rect x="70" y="166" width="58" height="6" rx="3" fill="${c.accent}"/>`;
    case 3:
      return `
        <circle cx="470" cy="190" r="128" fill="${c.accent}" opacity="0.9"/>
        <circle cx="470" cy="190" r="86" fill="none" stroke="${c.to}" stroke-width="3" opacity="0.45"/>
        <g fill="${c.soft}">
          ${Array.from({ length: 5 }, (_, r) => Array.from({ length: 7 }, (_, col) => `<circle cx="${460 + col * 24}" cy="${590 + r * 24}" r="5"/>`).join("")).join("")}
        </g>`;
    case 4:
      return `
        <path d="M0 610c120-70 220 36 340-18s200-28 260 14v194H0z" fill="${c.soft}"/>
        <path d="M0 676c140-52 230 28 350-8s190-14 250 22v110H0z" fill="${c.accent}" opacity="0.35"/>
        <circle cx="466" cy="206" r="86" fill="none" stroke="${c.accent}" stroke-width="8"/>
        <circle cx="466" cy="206" r="54" fill="${c.accent}" opacity="0.9"/>`;
    case 5:
      return `
        <rect x="42" y="42" width="516" height="716" rx="26" fill="none" stroke="${c.accent}" stroke-width="3"/>
        <rect x="64" y="64" width="472" height="672" rx="16" fill="none" stroke="${c.soft}" stroke-width="2"/>
        <circle cx="482" cy="644" r="78" fill="${c.soft}"/>
        <circle cx="482" cy="644" r="34" fill="${c.accent}"/>`;
    default:
      return `
        <rect x="392" y="104" width="168" height="168" rx="34" fill="${c.soft}"/>
        <rect x="432" y="144" width="168" height="168" rx="34" fill="none" stroke="${c.accent}" stroke-width="6"/>
        <rect x="70" y="640" width="130" height="10" rx="5" fill="${c.accent}"/>
        <circle cx="512" cy="650" r="16" fill="${c.accent}"/>`;
  }
}

for (const book of books) {
  const c = themes[book.theme];
  const maxLen = Math.max(...book.lines.map((l) => l.length));
  const fontSize = book.lines.length === 1 ? 66 : Math.max(36, Math.min(54, Math.floor(468 / (maxLen * 0.6))));
  const lineHeight = Math.round(fontSize * 1.32);
  const startY = book.lines.length === 1 ? 390 : 420 - ((book.lines.length - 1) * lineHeight) / 2;
  const titleSvg = book.lines
    .map((line, i) => `<text x="70" y="${Math.round(startY + i * lineHeight)}" font-size="${fontSize}" font-weight="700" fill="${c.fg}">${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`)
    .join("\n    ");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800" role="img" aria-label="${book.lines.join(" ")}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.from}"/>
      <stop offset="1" stop-color="${c.to}"/>
    </linearGradient>
    <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.28"/>
      <stop offset="0.5" stop-color="#fff" stop-opacity="0.10"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.16"/>
    </linearGradient>
  </defs>
  <rect width="600" height="800" fill="url(#bg)"/>
  ${decoration(book.pattern, c)}
  <rect width="26" height="800" fill="url(#spine)"/>
  <g font-family="'Prompt','IBM Plex Sans Thai','Tahoma','Leelawadee UI',sans-serif">
    <rect x="62" y="64" width="${Math.min(360, 30 + book.category.length * 15)}" height="36" rx="18" fill="${c.accent}"/>
    <text x="${62 + Math.min(360, 30 + book.category.length * 15) / 2}" y="88" font-size="17" font-weight="600" text-anchor="middle" fill="${book.theme === 5 ? "#FFF7EE" : c.to}">${book.category}</text>
    <text x="536" y="88" font-size="17" font-weight="600" text-anchor="end" fill="${c.fg}" opacity="0.72">${book.code}</text>
    ${titleSvg}
    <rect x="70" y="${Math.round(startY + (book.lines.length - 1) * lineHeight + 32)}" width="64" height="6" rx="3" fill="${c.accent}"/>
    <text x="70" y="706" font-size="22" font-weight="500" fill="${c.fg}" opacity="0.92">${book.author}</text>
    <line x1="70" y1="734" x2="530" y2="734" stroke="${c.fg}" stroke-opacity="0.22" stroke-width="1.5"/>
    <text x="70" y="762" font-size="15" font-weight="500" fill="${c.fg}" opacity="0.68">ห้องสมุดวิทยาลัยการอาชีพกันตัง</text>
    <text x="530" y="762" font-size="15" font-weight="600" text-anchor="end" fill="${c.fg}" opacity="0.68">${book.code}</text>
  </g>
</svg>
`;
  writeFileSync(join(outDir, `${book.code.toLowerCase()}.svg`), svg, "utf8");
}

console.log(`สร้างภาพปกตัวอย่าง ${books.length} ไฟล์ใน public/covers เรียบร้อยแล้ว`);
