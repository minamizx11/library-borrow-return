import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const BKK_OFFSET = 7 * HOUR;

type SeedStatus = "pending" | "borrowed" | "returned" | "rejected";

type SeedRecord = {
  studentCode: string;
  bookCode: string;
  status: SeedStatus;
  borrowDaysAgo?: number;
  returnDaysAgo?: number;
  pendingHoursAgo?: number;
  note?: string;
};

const books = [
  {
    code: "BK-001",
    title: "พื้นฐานการเขียนโปรแกรมภาษาไพธอน",
    author: "กิตติพงษ์ รักเรียน",
    category: "คอมพิวเตอร์และดิจิทัล",
    publisher: "สำนักพิมพ์ปัญญาพัฒน์",
    publishedYear: 2567,
    pages: 320,
    shelfLocation: "คอมพิวเตอร์ ชั้น 1 / A-01",
    totalQty: 5,
    coverUrl: "/covers/bk-001.svg",
    description:
      "ปูพื้นฐานการเขียนโปรแกรมตั้งแต่เริ่มต้นด้วยภาษาไพธอน ตั้งแต่ตัวแปร เงื่อนไข การวนซ้ำ ไปจนถึงฟังก์ชันและโครงสร้างข้อมูลพื้นฐาน พร้อมแบบฝึกหัดและตัวอย่างโจทย์ที่นำไปใช้ได้จริงในห้องเรียนและโครงงานนักศึกษา",
  },
  {
    code: "BK-002",
    title: "ออกแบบฐานข้อมูลและภาษา SQL",
    author: "ดร.สุปราณี วงศ์ทอง",
    category: "คอมพิวเตอร์และดิจิทัล",
    publisher: "สำนักพิมพ์เทคโนโลยีไทย",
    publishedYear: 2566,
    pages: 288,
    shelfLocation: "คอมพิวเตอร์ ชั้น 1 / A-02",
    totalQty: 4,
    coverUrl: "/covers/bk-002.svg",
    description:
      "อธิบายหลักการออกแบบฐานข้อมูลเชิงสัมพันธ์ การเขียนแบบจำลองอี–อาร์ การทำให้เป็นบรรทัดฐาน และการเขียนคำสั่ง SQL เพื่อสร้าง จัดการ และสืบค้นข้อมูล พร้อมกรณีศึกษาระบบยืม–คืนหนังสือสำหรับผู้เริ่มต้น",
  },
  {
    code: "BK-003",
    title: "พัฒนาเว็บแอปพลิเคชันสมัยใหม่ด้วย Next.js",
    author: "ณัฐพล มีสุข",
    category: "คอมพิวเตอร์และดิจิทัล",
    publisher: "สำนักพิมพ์โค้ดคลับ",
    publishedYear: 2568,
    pages: 412,
    shelfLocation: "คอมพิวเตอร์ ชั้น 1 / A-03",
    totalQty: 3,
    coverUrl: "/covers/bk-003.svg",
    description:
      "แนะนำการสร้างเว็บแอปพลิเคชันด้วยแนวคิดคอมโพเนนต์ การจัดการเส้นทาง การเชื่อมต่อฐานข้อมูล และการยืนยันตัวตนผู้ใช้งาน ด้วยเครื่องมือที่ใช้กันอย่างแพร่หลายในอุตสาหกรรม พร้อมตัวอย่างโปรเจกต์จริงทีละขั้นตอน",
  },
  {
    code: "BK-004",
    title: "งานไฟฟ้าและอิเล็กทรอนิกส์เบื้องต้น",
    author: "สมชาย ใจดี",
    category: "ช่างอุตสาหกรรม",
    publisher: "สำนักพิมพ์ช่างศึกษา",
    publishedYear: 2565,
    pages: 256,
    shelfLocation: "ช่างอุตสาหกรรม ชั้น 2 / B-01",
    totalQty: 4,
    coverUrl: "/covers/bk-004.svg",
    description:
      "เนื้อหาพื้นฐานสำหรับผู้เริ่มต้นงานไฟฟ้า ทั้งกฎของโอห์ม วงจรไฟฟ้ากระแสตรงและกระแสสลับ การอ่านสัญลักษณ์ทางไฟฟ้า การใช้อุปกรณ์วัด และความปลอดภัยในการปฏิบัติงาน พร้อมภาพประกอบและแบบฝึกหัดท้ายบท",
  },
  {
    code: "BK-005",
    title: "เขียนแบบเทคนิคและงานโรงงาน",
    author: "วุฒิชัย พงษ์ทอง",
    category: "ช่างอุตสาหกรรม",
    publisher: "สำนักพิมพ์ช่างศึกษา",
    publishedYear: 2566,
    pages: 240,
    shelfLocation: "ช่างอุตสาหกรรม ชั้น 2 / B-02",
    totalQty: 4,
    coverUrl: "/covers/bk-005.svg",
    description:
      "เรียนรู้หลักการเขียนแบบเทคนิคตามมาตรฐานสากล การอ่านภาพฉาย ภาพตัด และสัญลักษณ์ในงานช่าง ตั้งแต่การเขียนด้วยมือจนถึงการเขียนแบบด้วยคอมพิวเตอร์ เพื่อนำไปใช้ในงานผลิตและงานซ่อมบำรุง",
  },
  {
    code: "BK-006",
    title: "ระบบไฮดรอลิกและนิวแมติกส์ในงานอุตสาหกรรม",
    author: "เอกชัย มั่นคง",
    category: "ช่างอุตสาหกรรม",
    publisher: "สำนักพิมพ์อุตสาหกรรม",
    publishedYear: 2567,
    pages: 304,
    shelfLocation: "ช่างอุตสาหกรรม ชั้น 2 / B-03",
    totalQty: 3,
    coverUrl: "/covers/bk-006.svg",
    description:
      "อธิบายหลักการทำงานของระบบไฮดรอลิกและนิวแมติกส์ องค์ประกอบของวงจร วาล์วควบคุม และกระบอกสูบ พร้อมแนวทางการอ่านวงจรและการประยุกต์ใช้ในโรงงานอุตสาหกรรมอย่างปลอดภัย",
  },
  {
    code: "BK-007",
    title: "หลักการบัญชีเบื้องต้น",
    author: "ผศ.วันดี ศรีสุข",
    category: "บัญชีและการตลาด",
    publisher: "สำนักพิมพ์ธุรกิจรุ่งเรือง",
    publishedYear: 2566,
    pages: 276,
    shelfLocation: "บัญชีและการตลาด ชั้น 3 / C-01",
    totalQty: 5,
    coverUrl: "/covers/bk-007.svg",
    description:
      "ครอบคลุมความรู้พื้นฐานทางการบัญชี สมการบัญชี การบันทึกบัญชีตามระบบบัญชีคู่ การจัดทำงบการเงินเบื้องต้น และการวิเคราะห์รายการค้าที่เกิดขึ้นในกิจการ พร้อมตัวอย่างประกอบที่เข้าใจง่าย",
  },
  {
    code: "BK-008",
    title: "การตลาดดิจิทัลสำหรับผู้ประกอบการรุ่นใหม่",
    author: "ปวีณา ชัยมงคล",
    category: "บัญชีและการตลาด",
    publisher: "สำนักพิมพ์ธุรกิจรุ่งเรือง",
    publishedYear: 2568,
    pages: 332,
    shelfLocation: "บัญชีและการตลาด ชั้น 3 / C-02",
    totalQty: 3,
    coverUrl: "/covers/bk-008.svg",
    description:
      "แนะนำกลยุทธ์การตลาดออนไลน์ตั้งแต่การวางแผนเนื้อหา การใช้สื่อสังคมออนไลน์ การทำโฆษณาออนไลน์ ไปจนถึงการวัดผลลัพธ์ เพื่อช่วยให้ผู้ประกอบการรายย่อยสร้างแบรนด์และเข้าถึงลูกค้าได้อย่างมีประสิทธิภาพ",
  },
  {
    code: "BK-009",
    title: "หลักการบริหารงานขายและลูกค้าสัมพันธ์",
    author: "รศ.ดร.อนุชา ธีรวงศ์",
    category: "บัญชีและการตลาด",
    publisher: "สำนักพิมพ์ปัญญาวิวัฒน์",
    publishedYear: 2565,
    pages: 300,
    shelfLocation: "บัญชีและการตลาด ชั้น 3 / C-03",
    totalQty: 1,
    coverUrl: "/covers/bk-009.svg",
    description:
      "นำเสนอแนวคิดการบริหารงานขายสมัยใหม่ ตั้งแต่การวิเคราะห์ลูกค้า การนำเสนอสินค้า การปิดการขาย ไปจนถึงการดูแลความสัมพันธ์กับลูกค้าระยะยาว เพื่อสร้างยอดขายและความภักดีต่อแบรนด์อย่างยั่งยืน",
  },
  {
    code: "BK-010",
    title: "ประวัติศาสตร์ไทยในกระแสโลก",
    author: "ดร.ปรีชา ศิลปบรรเลง",
    category: "ความรู้ทั่วไป",
    publisher: "สำนักพิมพ์แสงปัญญา",
    publishedYear: 2567,
    pages: 384,
    shelfLocation: "ความรู้ทั่วไป ชั้น 4 / D-01",
    totalQty: 4,
    coverUrl: "/covers/bk-010.svg",
    description:
      "เรียบเรียงเหตุการณ์สำคัญทางประวัติศาสตร์ไทยตั้งแต่อดีตจนถึงปัจจุบัน โดยเชื่อมโยงกับบริบทของโลกในแต่ละยุคสมัย ช่วยให้ผู้อ่านเข้าใจพัฒนาการทางสังคม เศรษฐกิจ และการเมืองของไทยอย่างเป็นองค์รวม",
  },
  {
    code: "BK-011",
    title: "ศิลปะการพูดและการสื่อสารในที่สาธารณะ",
    author: "จิราพร สุวรรณดี",
    category: "ความรู้ทั่วไป",
    publisher: "สำนักพิมพ์แสงปัญญา",
    publishedYear: 2566,
    pages: 228,
    shelfLocation: "ความรู้ทั่วไป ชั้น 4 / D-02",
    totalQty: 3,
    coverUrl: "/covers/bk-011.svg",
    description:
      "พัฒนาทักษะการพูดต่อหน้าชุมชน ตั้งแต่การวิเคราะห์ผู้ฟัง การจัดโครงเรื่อง การใช้ภาษาและน้ำเสียง ไปจนถึงการใช้อากัปกิริยาและการรับมือกับความประหม่า พร้อมกิจกรรมฝึกปฏิบัติท้ายบท",
  },
  {
    code: "BK-012",
    title: "จิตวิทยาเชิงบวกสำหรับวัยรุ่น",
    author: "นพ.ธาวิน เอื้ออาทร",
    category: "ความรู้ทั่วไป",
    publisher: "สำนักพิมพ์ใจดี",
    publishedYear: 2568,
    pages: 264,
    shelfLocation: "ความรู้ทั่วไป ชั้น 4 / D-03",
    totalQty: 3,
    coverUrl: "/covers/bk-012.svg",
    description:
      "หนังสือที่ช่วยให้วัยรุ่นเข้าใจตนเองและจัดการอารมณ์ได้ดีขึ้น ผ่านแนวคิดจิตวิทยาเชิงบวก เรื่องการเห็นคุณค่าในตนเอง การสร้างความสัมพันธ์ที่ดี และการตั้งเป้าหมายในชีวิตอย่างสมดุล",
  },
];

const students = [
  {
    studentId: "6601100001",
    nationalId: "1103700012346",
    fullName: "นายธนกฤต สุขใจ",
    department: "แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล",
    level: "ปวส.",
  },
  {
    studentId: "6601100002",
    nationalId: "1509900123453",
    fullName: "นางสาวพิมพ์ชนก แก้วมณี",
    department: "แผนกวิชาการบัญชี",
    level: "ปวส.",
  },
  {
    studentId: "6601100003",
    nationalId: "1200500234562",
    fullName: "นายอนันต์ ชูเกียรติ",
    department: "แผนกวิชาช่างไฟฟ้ากำลัง",
    level: "ปวส.",
  },
];

/**
 * ตัวอย่างรายการยืม–คืน ครบทุกสถานะ
 * - 6601100001 : กำลังยืม 2 เล่ม + รออนุมัติ 1 รายการ (ครบโควตา 3 เล่ม) และ BK-009 เหลือ 0 เล่ม
 * - 6601100002 : กำลังยืม 3 เล่ม โดย 1 รายการเกินกำหนด (BK-005)
 * - 6601100003 : กำลังยืม 1 เล่ม + รออนุมัติ 1 รายการ
 */
const seedRecords: SeedRecord[] = [
  // นายธนกฤต สุขใจ (6601100001)
  { studentCode: "6601100001", bookCode: "BK-001", status: "borrowed", borrowDaysAgo: 2 },
  { studentCode: "6601100001", bookCode: "BK-009", status: "borrowed", borrowDaysAgo: 5 },
  { studentCode: "6601100001", bookCode: "BK-002", status: "pending", pendingHoursAgo: 3 },
  { studentCode: "6601100001", bookCode: "BK-003", status: "returned", borrowDaysAgo: 20, returnDaysAgo: 15 },
  { studentCode: "6601100001", bookCode: "BK-010", status: "returned", borrowDaysAgo: 45, returnDaysAgo: 36 },
  { studentCode: "6601100001", bookCode: "BK-007", status: "returned", borrowDaysAgo: 75, returnDaysAgo: 68 },
  {
    studentCode: "6601100001",
    bookCode: "BK-004",
    status: "rejected",
    pendingHoursAgo: 96,
    note: "หนังสือถูกจองโดยนักศึกษาอื่นในรายวิชาเดียวกัน",
  },

  // นางสาวพิมพ์ชนก แก้วมณี (6601100002)
  { studentCode: "6601100002", bookCode: "BK-005", status: "borrowed", borrowDaysAgo: 12 },
  { studentCode: "6601100002", bookCode: "BK-008", status: "borrowed", borrowDaysAgo: 1 },
  { studentCode: "6601100002", bookCode: "BK-011", status: "pending", pendingHoursAgo: 1 },
  { studentCode: "6601100002", bookCode: "BK-007", status: "returned", borrowDaysAgo: 70, returnDaysAgo: 65 },
  { studentCode: "6601100002", bookCode: "BK-012", status: "returned", borrowDaysAgo: 40, returnDaysAgo: 30 },
  {
    studentCode: "6601100002",
    bookCode: "BK-003",
    status: "rejected",
    pendingHoursAgo: 120,
    note: "ยังมียอดค้างส่งหนังสือที่เกินกำหนด กรุณาคืนหนังสือก่อนยืมรายการใหม่",
  },

  // นายอนันต์ ชูเกียรติ (6601100003)
  { studentCode: "6601100003", bookCode: "BK-006", status: "borrowed", borrowDaysAgo: 3 },
  { studentCode: "6601100003", bookCode: "BK-002", status: "pending", pendingHoursAgo: 0.5 },
  { studentCode: "6601100003", bookCode: "BK-012", status: "returned", borrowDaysAgo: 24, returnDaysAgo: 19 },
  { studentCode: "6601100003", bookCode: "BK-004", status: "returned", borrowDaysAgo: 105, returnDaysAgo: 100 },
  { studentCode: "6601100003", bookCode: "BK-010", status: "returned", borrowDaysAgo: 85, returnDaysAgo: 80 },
  { studentCode: "6601100003", bookCode: "BK-007", status: "returned", borrowDaysAgo: 58, returnDaysAgo: 52 },
  { studentCode: "6601100003", bookCode: "BK-005", status: "returned", borrowDaysAgo: 140, returnDaysAgo: 129 },
  { studentCode: "6601100003", bookCode: "BK-001", status: "returned", borrowDaysAgo: 35, returnDaysAgo: 28 },
];

/** เวลาตี 0 ของวันตามเวลาไทย (คืนค่าเป็น timestamp UTC) */
function startOfBangkokDay(date: Date): number {
  return Math.floor((date.getTime() + BKK_OFFSET) / DAY) * DAY - BKK_OFFSET;
}

function daysLateAt(returnDate: Date, dueDate: Date): number {
  return Math.max(0, Math.round((startOfBangkokDay(returnDate) - startOfBangkokDay(dueDate)) / DAY));
}

async function main() {
  console.log("กำลังเริ่มสร้างข้อมูลตัวอย่าง...");
  const now = new Date();

  // ล้างข้อมูลเดิม (เรียงตาม foreign key)
  await prisma.borrowRecord.deleteMany();
  await prisma.book.deleteMany();
  await prisma.user.deleteMany();

  // 1) ผู้ดูแลระบบ
  const adminPasswordHash = await bcrypt.hash("admin1234", 10);
  const admin = await prisma.user.create({
    data: {
      role: "admin",
      username: "admin",
      passwordHash: adminPasswordHash,
      fullName: "ผู้ดูแลระบบ ห้องสมุดวิทยาลัยการอาชีพกันตัง",
      department: "งานห้องสมุดและสารสนเทศ",
      isActive: true,
    },
  });

  // 2) นักศึกษา 3 คน (ต่างแผนกวิชา)
  const studentIdByCode = new Map<string, number>();
  for (const student of students) {
    const created = await prisma.user.create({
      data: {
        role: "student",
        studentId: student.studentId,
        nationalId: student.nationalId,
        fullName: student.fullName,
        department: student.department,
        level: student.level,
        isActive: true,
      },
    });
    studentIdByCode.set(student.studentId, created.id);
  }

  // 3) หนังสือ 12 เล่ม
  const bookIdByCode = new Map<string, number>();
  for (const book of books) {
    const created = await prisma.book.create({
      data: {
        bookCode: book.code,
        title: book.title,
        author: book.author,
        category: book.category,
        publisher: book.publisher,
        publishedYear: book.publishedYear,
        pages: book.pages,
        shelfLocation: book.shelfLocation,
        coverUrl: book.coverUrl,
        totalQty: book.totalQty,
        availableQty: book.totalQty, // จะถูกตัดตามรายการที่กำลังยืมด้านล่าง
        description: book.description,
      },
    });
    bookIdByCode.set(book.code, created.id);
  }

  // 4) รายการยืม–คืน
  for (const record of seedRecords) {
    const userId = studentIdByCode.get(record.studentCode);
    const bookId = bookIdByCode.get(record.bookCode);
    if (!userId || !bookId) {
      throw new Error(`ไม่พบข้อมูลอ้างอิง: ${record.studentCode} / ${record.bookCode}`);
    }

    if (record.status === "pending") {
      const createdAt = new Date(now.getTime() - (record.pendingHoursAgo ?? 1) * HOUR);
      await prisma.borrowRecord.create({
        data: {
          userId,
          bookId,
          status: "pending",
          note: record.note ?? null,
          createdAt,
          updatedAt: createdAt,
        },
      });
      continue;
    }

    if (record.status === "rejected") {
      const createdAt = new Date(now.getTime() - (record.pendingHoursAgo ?? 72) * HOUR);
      const updatedAt = new Date(createdAt.getTime() + 3 * HOUR);
      await prisma.borrowRecord.create({
        data: {
          userId,
          bookId,
          status: "rejected",
          approvedBy: admin.id,
          note: record.note ?? "ผู้ดูแลระบบไม่อนุมัติคำขอ",
          createdAt,
          updatedAt,
        },
      });
      continue;
    }

    const borrowDate = new Date(now.getTime() - (record.borrowDaysAgo ?? 1) * DAY);
    const dueDate = new Date(borrowDate.getTime() + 7 * DAY);
    const createdAt = new Date(borrowDate.getTime() - 2 * HOUR);

    if (record.status === "borrowed") {
      const overdue = dueDate.getTime() < now.getTime();
      await prisma.borrowRecord.create({
        data: {
          userId,
          bookId,
          status: overdue ? "overdue" : "borrowed",
          borrowDate,
          dueDate,
          approvedBy: admin.id,
          createdAt,
          updatedAt: borrowDate,
        },
      });
      continue;
    }

    // returned
    const returnDate = new Date(now.getTime() - (record.returnDaysAgo ?? 1) * DAY);
    const fineAmount = daysLateAt(returnDate, dueDate) * 5;
    await prisma.borrowRecord.create({
      data: {
        userId,
        bookId,
        status: "returned",
        borrowDate,
        dueDate,
        returnedAt: returnDate,
        fineAmount,
        approvedBy: admin.id,
        createdAt,
        updatedAt: returnDate,
      },
    });
  }

  // 5) คำนวณจำนวนเล่มคงเหลือจากรายการที่กำลังยืมอยู่จริง
  for (const book of books) {
    const bookId = bookIdByCode.get(book.code)!;
    const activeCount = await prisma.borrowRecord.count({
      where: { bookId, status: { in: ["borrowed", "overdue"] } },
    });
    await prisma.book.update({
      where: { id: bookId },
      data: { availableQty: Math.max(0, book.totalQty - activeCount) },
    });
  }

  const [userCount, bookCount, recordCount] = await Promise.all([
    prisma.user.count(),
    prisma.book.count(),
    prisma.borrowRecord.count(),
  ]);
  console.log(`สร้างข้อมูลสำเร็จ: ผู้ใช้ ${userCount} คน, หนังสือ ${bookCount} เล่ม, รายการยืม–คืน ${recordCount} รายการ`);
}

main()
  .catch((error) => {
    console.error("สร้างข้อมูลตัวอย่างไม่สำเร็จ:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
