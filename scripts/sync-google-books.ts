import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { searchGoogleBooks, SHELF_BY_CATEGORY } from "../src/lib/google-books";

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile();

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "file:./dev.db";
}

const prisma = new PrismaClient();

const TARGET_TOTAL_BOOKS = 200;
const REQUEST_DELAY_MS = 400;

const SEARCH_PLANS: Array<{ category: string; query: string; target: number }> = [
  // ช่างอุตสาหกรรม (ปวช. 1-3 / ปวส. 1-2)
  { category: "ช่างอุตสาหกรรม", query: "ช่างไฟฟ้ากำลัง งานไฟฟ้าและอิเล็กทรอนิกส์", target: 6 },
  { category: "ช่างอุตสาหกรรม", query: "วงจรไฟฟ้า เครื่องกลไฟฟ้า หม้อแปลง", target: 6 },
  { category: "ช่างอุตสาหกรรม", query: "อิเล็กทรอนิกส์ ดิจิทัล ไมโครคอนโทรลเลอร์", target: 6 },
  { category: "ช่างอุตสาหกรรม", query: "ช่างยนต์ เครื่องยนต์เบนซิน ดีเซล", target: 6 },
  { category: "ช่างอุตสาหกรรม", query: "เขียนแบบเทคนิค เขียนแบบวิศวกรรม ช่างกลโรงงาน", target: 6 },
  { category: "ช่างอุตสาหกรรม", query: "ช่างเชื่อมโลหะ งานเชื่อม", target: 5 },
  { category: "ช่างอุตสาหกรรม", query: "ช่างก่อสร้าง โยธา คอนกรีต", target: 5 },
  { category: "ช่างอุตสาหกรรม", query: "ไฮดรอลิก นิวแมติกส์ ระบบอัตโนมัติ", target: 5 },
  { category: "ช่างอุตสาหกรรม", query: "ความปลอดภัยในงานอุตสาหกรรม บำรุงรักษาเครื่องจักร", target: 4 },

  // คอมพิวเตอร์และดิจิทัล
  { category: "คอมพิวเตอร์และดิจิทัล", query: "เขียนโปรแกรม Python ภาษาไทย", target: 6 },
  { category: "คอมพิวเตอร์และดิจิทัล", query: "การเขียนโปรแกรมภาษา C Java", target: 6 },
  { category: "คอมพิวเตอร์และดิจิทัล", query: "พัฒนาเว็บไซต์ HTML CSS JavaScript PHP", target: 6 },
  { category: "คอมพิวเตอร์และดิจิทัล", query: "ระบบฐานข้อมูล SQL การออกแบบฐานข้อมูล", target: 6 },
  { category: "คอมพิวเตอร์และดิจิทัล", query: "เครือข่ายคอมพิวเตอร์ ความปลอดภัยไซเบอร์", target: 6 },
  { category: "คอมพิวเตอร์และดิจิทัล", query: "คอมพิวเตอร์กราฟิก มัลติมีเดีย Photoshop", target: 5 },
  { category: "คอมพิวเตอร์และดิจิทัล", query: "ปัญญาประดิษฐ์ AI IoT อินเทอร์เน็ตของสรรพสิ่ง", target: 6 },

  // บัญชีและการตลาด / บริหารธุรกิจ
  { category: "บัญชีและการตลาด", query: "การบัญชีเบื้องต้น บัญชีชั้นกลาง บัญชีขั้นสูง", target: 6 },
  { category: "บัญชีและการตลาด", query: "การบัญชีต้นทุน บัญชีบริหาร", target: 5 },
  { category: "บัญชีและการตลาด", query: "ภาษีอากร การบัญชีภาษีอากร", target: 5 },
  { category: "บัญชีและการตลาด", query: "การตลาด การตลาดดิจิทัล ออนไลน์", target: 6 },
  { category: "บัญชีและการตลาด", query: "การจัดการธุรกิจ ผู้ประกอบการ ธุรกิจขนาดย่อม", target: 5 },
  { category: "บัญชีและการตลาด", query: "ศิลปะการขาย การค้าปลีก การบริการลูกค้า", target: 5 },
  { category: "บัญชีและการตลาด", query: "โลจิสติกส์ ซัพพลายเชน การจัดการคลังสินค้า", target: 6 },

  // ความรู้ทั่วไป บริการ คหกรรม และวิชาพื้นฐาน ปวช./ปวส.
  { category: "ความรู้ทั่วไป", query: "การโรงแรม การท่องเที่ยว มัคคุเทศก์", target: 5 },
  { category: "ความรู้ทั่วไป", query: "ศิลปกรรม การออกแบบเบื้องต้น", target: 5 },
  { category: "ความรู้ทั่วไป", query: "คหกรรม อาหารและโภชนาการ เบเกอรี่", target: 5 },
  { category: "ความรู้ทั่วไป", query: "คณิตศาสตร์พื้นฐาน คณิตศาสตร์ช่าง", target: 5 },
  { category: "ความรู้ทั่วไป", query: "ฟิสิกส์พื้นฐาน วิทยาศาสตร์เพื่ออาชีพ", target: 5 },
  { category: "ความรู้ทั่วไป", query: "ภาษาอังกฤษเพื่อการสื่อสาร ภาษาอังกฤษอาชีพ", target: 5 },
  { category: "ความรู้ทั่วไป", query: "ภาษาไทยเพื่อการสื่อสาร การเขียนรายงาน", target: 4 },
  { category: "ความรู้ทั่วไป", query: "กฎหมายธุรกิจ จริยธรรมวิชาชีพ", target: 4 },
  { category: "ความรู้ทั่วไป", query: "จิตวิทยาการทำงาน ทักษะการสื่อสาร", target: 4 },
];

const BLOCKED_TITLE_PATTERN =
  /นิตยสาร|วารสาร|เทคโนโลยีชาวบ้าน|ฉบับที่|บรรณานุกรม|รายงานการศึกษา|การสอบเลื่อนชั้น|ราชกิจจานุเบกษา|ประชุมวิชาการ|วิทยานิพนธ์/;

function isGoodThaiBook(title: string, hasCover: boolean): boolean {
  if (!hasCover) return false;
  if (!/[ก-๙]{2,}/.test(title)) return false;
  if (BLOCKED_TITLE_PATTERN.test(title)) return false;
  return true;
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getStartingGbIndex(): Promise<number> {
  const existing = await prisma.book.findMany({
    where: { bookCode: { startsWith: "GB-" } },
    select: { bookCode: true },
  });
  let maxNum = 0;
  for (const row of existing) {
    const match = row.bookCode.match(/^GB-(\d+)$/i);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return maxNum + 1;
}

async function main() {
  console.log("กำลังดึงหนังสือสายอาชีวศึกษา (ปวช. 1-3 และ ปวส. 1-2) จาก Google Books API...");
  console.log(`GOOGLE_BOOKS_API_KEY: ${process.env.GOOGLE_BOOKS_API_KEY ? "พบใน .env" : "ไม่พบ (ใช้โควตาแบบสาธารณะ)"}\n`);

  const existingBooks = await prisma.book.findMany({ select: { title: true, bookCode: true } });
  const existingTitles = new Set(existingBooks.map((b) => normalizeTitle(b.title)));
  const seenIsbns = new Set<string>();
  const startCount = existingBooks.length;

  let codeCounter = await getStartingGbIndex();
  let totalAdded = 0;
  let totalSkipped = 0;
  const addedByCategory: Record<string, number> = {};

  console.log(`จำนวนหนังสือเดิมในฐานข้อมูล: ${startCount} เล่ม | เป้าหมายรวม: ~${TARGET_TOTAL_BOOKS} เล่ม | เริ่มรหัสที่: GB-${String(codeCounter).padStart(3, "0")}\n`);

  for (const plan of SEARCH_PLANS) {
    if (startCount + totalAdded >= TARGET_TOTAL_BOOKS) {
      console.log(`\nถึงเป้าหมายรวม ${TARGET_TOTAL_BOOKS} เล่มแล้ว หยุดการดึงข้อมูล`);
      break;
    }

    console.log(`→ [${plan.category}] ค้นหา: "${plan.query}" (เป้า ${plan.target} เล่ม)`);
    let addedInPlan = 0;

    for (let page = 0; page < 2; page++) {
      if (addedInPlan >= plan.target || startCount + totalAdded >= TARGET_TOTAL_BOOKS) break;

      const startIndex = page * 40;
      try {
        const items = await searchGoogleBooks({
          query: plan.query,
          category: plan.category,
          maxResults: 40,
          startIndex,
          langRestrict: "th",
          retries: 3,
        });

        if (items.length === 0) break;

        const candidates = items.filter((item) => isGoodThaiBook(item.title, Boolean(item.coverUrl)));

        for (const item of candidates) {
          if (addedInPlan >= plan.target || startCount + totalAdded >= TARGET_TOTAL_BOOKS) break;

          const normTitle = normalizeTitle(item.title);
          const normIsbn = item.isbn?.replace(/[^0-9Xx]/g, "") || null;

          if (existingTitles.has(normTitle) || (normIsbn && seenIsbns.has(normIsbn))) {
            totalSkipped += 1;
            continue;
          }

          const bookCode = `GB-${String(codeCounter).padStart(3, "0")}`;
          codeCounter += 1;
          const shelfLocation = SHELF_BY_CATEGORY[item.category] ?? "ความรู้ทั่วไป ชั้น 4 / D-GB";
          const totalQty = 3;

          await prisma.book.create({
            data: {
              bookCode,
              title: item.title.slice(0, 200),
              author: item.author.slice(0, 150),
              category: item.category,
              publisher: item.publisher ? item.publisher.slice(0, 120) : null,
              publishedYear: item.publishedYear,
              pages: item.pages,
              coverUrl: item.coverUrl,
              description: item.description.slice(0, 2000),
              shelfLocation,
              totalQty,
              availableQty: totalQty,
            },
          });

          existingTitles.add(normTitle);
          if (normIsbn) seenIsbns.add(normIsbn);
          addedInPlan += 1;
          totalAdded += 1;
          addedByCategory[item.category] = (addedByCategory[item.category] ?? 0) + 1;
          console.log(`  + [${bookCode}] ${item.title}`);
        }

        await sleep(REQUEST_DELAY_MS);
      } catch (error) {
        console.error(
          `  ! เกิดข้อผิดพลาดในการค้นหา "${plan.query}" (startIndex=${startIndex}):`,
          error instanceof Error ? error.message : error
        );
        break;
      }
    }

    if (addedInPlan === 0) {
      console.log("  (ไม่พบรายการใหม่เพิ่มเติมในคำค้นนี้)");
    }
  }

  const finalCount = await prisma.book.count();
  const groupCounts = await prisma.book.groupBy({ by: ["category"], _count: true });

  console.log("\n========================================");
  console.log(`สรุปผลการนำเข้า (Google Books API)`);
  console.log(`- เพิ่มหนังสือใหม่: ${totalAdded} เล่ม`);
  console.log(`- ข้ามรายการซ้ำ: ${totalSkipped} เล่ม`);
  console.log(`- จำนวนรวมทั้งหมดในคลัง: ${finalCount} เล่ม`);
  console.log("- แยกตามหมวดหมู่ที่เพิ่มรอบนี้:");
  for (const [cat, cnt] of Object.entries(addedByCategory)) {
    console.log(`    * ${cat}: +${cnt} เล่ม`);
  }
  console.log("- ยอดรวมปัจจุบันในฐานข้อมูลแยกตามหมวดหมู่:");
  for (const row of groupCounts) {
    console.log(`    * ${row.category}: ${row._count} เล่ม`);
  }
  console.log("========================================");
}

main()
  .catch((error) => {
    console.error("ซิงก์ข้อมูลจาก Google Books ไม่สำเร็จ:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
