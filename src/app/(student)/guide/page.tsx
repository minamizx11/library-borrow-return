import {
  ArrowRight,
  Banknote,
  BookMarked,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Phone,
  Search,
  Send,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { BOOK_CATEGORIES, COLLEGE_NAME } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getLibrarySettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "กติกา & ชั้นหนังสือ",
};

const SHELF_MAP = [
  {
    zone: "ชั้น A",
    category: BOOK_CATEGORIES[0],
    location: "โซนซ้ายหน้าห้องสมุด (แถว A1–A4)",
    summary: "โปรแกรมมิ่ง, ฐานข้อมูล, เครือข่าย, AI และเทคโนโลยีธุรกิจดิจิทัล",
    accent: "from-[#7B112C] to-[#5E0C21]",
  },
  {
    zone: "ชั้น B",
    category: BOOK_CATEGORIES[1],
    location: "โซนกลางฝั่งหน้าต่าง (แถว B1–B5)",
    summary: "ช่างยนต์, ช่างไฟฟ้ากำลัง, งานเชื่อม, เขียนแบบและเครื่องมือกล",
    accent: "from-[#5A3A2E] to-[#3E271E]",
  },
  {
    zone: "ชั้น C",
    category: BOOK_CATEGORIES[2],
    location: "โซนกลางฝั่งขวา (แถว C1–C4)",
    summary: "การบัญชี, ภาษีอากร, การตลาด, การเงิน และธุรกิจค้าปลีก",
    accent: "from-[#8F6E17] to-[#6B510E]",
  },
  {
    zone: "ชั้น D",
    category: BOOK_CATEGORIES[3],
    location: "โซนด้านหลังห้องอ่าน (แถว D1–D3)",
    summary: "ภาษาอังกฤษ, การสื่อสาร, กฎหมายเบื้องต้น, สุขศึกษา และความรู้ทั่วไป",
    accent: "from-[#7B112C] to-[#4E0A1B]",
  },
] as const;

const BORROW_STEPS = [
  {
    step: "01",
    title: "ค้นหาหนังสือ",
    desc: "เลือกหมวดหมู่หรือค้นหาชื่อหนังสือในคลัง เพื่อตรวจสอบสถานะว่างและตำแหน่งชั้นวาง",
    icon: Search,
  },
  {
    step: "02",
    title: "ส่งคำขอยืมออนไลน์",
    desc: "กดปุ่มส่งคำขอยืมในหน้ารายละเอียดหนังสือ (ระบบยังไม่ตัดสต็อกจนกว่าเจ้าหน้าที่จะอนุมัติ)",
    icon: Send,
  },
  {
    step: "03",
    title: "รับหนังสือที่เคาน์เตอร์",
    desc: "เมื่อผู้ดูแลระบบอนุมัติคำขอแล้ว นำรหัสนักศึกษาไปรับหนังสือได้ที่เคาน์เตอร์ห้องสมุด",
    icon: CheckCircle2,
  },
  {
    step: "04",
    title: "คืนตามกำหนด",
    desc: "ติดตามวันครบกำหนดในหน้า “การยืมของฉัน” และนำหนังสือมาคืนก่อนครบกำหนดเพื่อเลี่ยงค่าปรับ",
    icon: BookOpen,
  },
] as const;

export default async function GuidePage() {
  const [settings, groupedBooks] = await Promise.all([
    getLibrarySettings(),
    prisma.book.groupBy({
      by: ["category"],
      _count: { _all: true },
      _sum: { availableQty: true },
    }),
  ]);

  const countByCategory = new Map<string, { titles: number; available: number }>();
  for (const row of groupedBooks) {
    countByCategory.set(row.category, {
      titles: row._count._all,
      available: row._sum.availableQty ?? 0,
    });
  }

  const totalTitles = groupedBooks.reduce((sum, row) => sum + row._count._all, 0);

  return (
    <div className="space-y-8">
      {/* ส่วนหัว */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#7B112C] via-[#5E0C21] to-[#3E271E] p-6 text-white shadow-maroon sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#C59B27]/20 blur-2xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#C59B27]/40 bg-white/10 px-3 py-1 text-xs font-semibold text-[#F6E3A1]">
              <BookMarked className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              คู่มือประจำห้องสมุด
            </p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              กติกา &amp; แผนผังชั้นหนังสือ
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-white/85">
              ข้อมูลเวลาเปิด–ปิด ระเบียบการยืม–คืน ค่าปรับ และแผนผังหมวดหมู่หนังสือของห้องสมุด{COLLEGE_NAME}
              เพื่อให้นักศึกษาระดับ ปวช. และ ปวส. ใช้งานได้สะดวกรวดเร็ว
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-sm">
              <span className="block text-white/70">จำนวนหนังสือในคลัง</span>
              <span className="mt-0.5 block text-lg font-bold text-[#F6E3A1] tabular-nums">
                {totalTitles.toLocaleString("th-TH")} รายการ
              </span>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-sm">
              <span className="block text-white/70">จำนวนโซนชั้นวาง</span>
              <span className="mt-0.5 block text-lg font-bold text-white tabular-nums">4 โซน (A–D)</span>
            </div>
          </div>
        </div>
      </section>

      {/* เวลาเปิด-ปิด & ข้อมูลติดต่อ */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Clock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">เวลาเปิด–ปิดให้บริการ</h2>
              <p className="text-xs text-ink-muted">อาคารวิทยบริการ ห้องสมุด{COLLEGE_NAME}</p>
            </div>
          </div>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2">
              <dt className="text-ink-muted">วันจันทร์ – วันศุกร์</dt>
              <dd className="font-semibold text-ink tabular-nums">08:00 – 16:30 น.</dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2">
              <dt className="text-ink-muted">พักเที่ยง (เคาน์เตอร์รับ–คืน)</dt>
              <dd className="font-semibold text-ink tabular-nums">12:00 – 13:00 น.</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-muted">วันเสาร์–อาทิตย์ / นักขัตฤกษ์</dt>
              <dd className="font-semibold text-status-redText">ปิดให้บริการ</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C59B27]/15 text-[#8F6E17] dark:text-[#E7C65E]">
              <MapPin className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">ที่อยู่และการติดต่อ</h2>
              <p className="text-xs text-ink-muted">ติดต่อสอบถามเจ้าหน้าที่ห้องสมุด</p>
            </div>
          </div>
          <div className="mt-4 space-y-3 text-sm text-ink-muted">
            <p className="leading-relaxed">
              <span className="font-semibold text-ink">ห้องสมุด{COLLEGE_NAME}</span>
              <br />
              ต.กันตังใต้ อ.กันตัง จ.ตรัง 92110
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Phone className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                เคาน์เตอร์บรรณารักษ์ (ในเวลาราชการ)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* การ์ดกติกาสดจาก library_settings */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink sm:text-xl">กติกาการยืม–คืน และค่าปรับ</h2>
            <p className="text-sm text-ink-muted">
              แสดงเงื่อนไขปัจจุบันจากระบบห้องสมุดโดยตรง
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="mt-3 text-xs font-medium text-ink-muted">โควตาการยืมสูงสุด</p>
            <p className="mt-1 text-2xl font-bold text-primary tabular-nums">
              {settings.maxBorrowBooks} <span className="text-sm font-semibold text-ink">เล่ม/คน</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">นับรวมคำขอที่รออนุมัติ</p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-blue text-status-blueText">
              <CalendarClock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="mt-3 text-xs font-medium text-ink-muted">ระยะเวลายืมต่อครั้ง</p>
            <p className="mt-1 text-2xl font-bold text-ink tabular-nums">
              {settings.borrowDays} <span className="text-sm font-semibold text-ink-muted">วัน</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">นับจากวันที่เจ้าหน้าที่อนุมัติ</p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-red text-status-redText">
              <Banknote className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="mt-3 text-xs font-medium text-ink-muted">อัตราค่าปรับคืนช้า</p>
            <p className="mt-1 text-2xl font-bold text-status-redText tabular-nums">
              {settings.finePerDay} <span className="text-sm font-semibold text-ink">บาท/เล่ม/วัน</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">คำนวณอัตโนมัติเมื่อเกินกำหนด</p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-amber text-status-amberText">
              <ShieldAlert className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="mt-3 text-xs font-medium text-ink-muted">เงื่อนไขระงับสิทธิ์ยืมเพิ่ม</p>
            <ul className="mt-2 space-y-1 text-xs font-medium text-ink">
              <li>
                • มีหนังสือเกินกำหนด:{" "}
                <span className={settings.blockOnOverdue ? "text-status-redText" : "text-status-greenText"}>
                  {settings.blockOnOverdue ? "ระงับชั่วคราว" : "ไม่ระงับ"}
                </span>
              </li>
              <li>
                • มีค่าปรับค้างชำระ:{" "}
                <span className={settings.blockOnUnpaidFine ? "text-status-redText" : "text-status-greenText"}>
                  {settings.blockOnUnpaidFine ? "ระงับชั่วคราว" : "ไม่ระงับ"}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* แผนผังชั้นวางหนังสือ A / B / C / D */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Layers className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-ink sm:text-xl">แผนผังชั้นวางหนังสือ (A / B / C / D)</h2>
            <p className="text-sm text-ink-muted">เลือกหมวดหมู่เพื่อกรองดูหนังสือในคลังได้ทันที</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SHELF_MAP.map((shelf) => {
            const stat = countByCategory.get(shelf.category) ?? { titles: 0, available: 0 };
            return (
              <div
                key={shelf.zone}
                className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card transition hover:border-primary/35"
              >
                <div className={`bg-gradient-to-r ${shelf.accent} px-5 py-3.5 text-white`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg font-bold tracking-wide">{shelf.zone}</span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                      {stat.titles.toLocaleString("th-TH")} รายการ
                    </span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-base font-bold text-ink">{shelf.category}</h3>
                  <p className="mt-1 text-xs font-medium text-[#8F6E17] dark:text-[#E7C65E]">
                    {shelf.location}
                  </p>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-ink-muted">
                    {shelf.summary}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
                    <span className="text-xs text-ink-muted tabular-nums">
                      ว่างพร้อมยืม {stat.available.toLocaleString("th-TH")} เล่ม
                    </span>
                    <Link
                      href={`/books?category=${encodeURIComponent(shelf.category)}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition hover:text-primary-hover"
                    >
                      ดูหมวดนี้
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ขั้นตอนการยืม-คืนออนไลน์ 4 ขั้นตอน */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <h2 className="text-lg font-bold text-ink sm:text-xl">ขั้นตอนการยืม–คืนออนไลน์ 4 ขั้นตอน</h2>
        <p className="mt-1 text-sm text-ink-muted">
          สรุปสั้น ๆ เข้าใจง่ายสำหรับนักศึกษาระดับ ปวช. และ ปวส.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BORROW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-xl border border-line/80 bg-canvas/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-lg font-bold text-[#C59B27] tabular-nums">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-ink">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
