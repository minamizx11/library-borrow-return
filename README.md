# ระบบยืม–คืนหนังสือห้องสมุดออนไลน์ (Kantang Library System)

ระบบยืม–คืนหนังสือห้องสมุด **วิทยาลัยการอาชีพกันตัง** อำเภอกันตัง จังหวัดตรัง
พัฒนาเพื่อโครงงานระดับประกาศนียบัตรวิชาชีพชั้นสูง ชั้นปีที่ 2 (ปวส.2)

- **Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS 3 · Prisma 6 · SQLite
- **ภาษา:** ภาษาไทย 100% · โทนสีเลือดหมู `#7B112C` คู่ทองสถาบัน `#C59B27`
- **Authentication:** JWT (HS256) ใน HttpOnly Cookie ชื่อ `kantang_session` อายุ 12 ชั่วโมง + ตรวจสิทธิ์ซ้ำที่ Middleware, Server Component และ API ทุกเส้นทาง

## วิธีรันโปรเจกต์

ต้องมี Node.js 20 ขึ้นไป (ทดสอบด้วย Node 22)

```bash
# 1) ติดตั้งแพ็กเกจ (จะรัน prisma generate ให้อัตโนมัติ)
npm install

# 2) สร้างฐานข้อมูล SQLite + ข้อมูลตัวอย่าง (seed)
npm run setup

# 3) รันในโหมดพัฒนา
npm run dev
```

เปิดเบราว์เซอร์ที่ <http://localhost:3000> ระบบจะพาไปหน้า `/login`

> ไฟล์ฐานข้อมูลอยู่ที่ `prisma/dev.db` · กำหนดค่า `DATABASE_URL="file:./dev.db"` และ `AUTH_SECRET` ไว้ใน `.env` แล้ว

### คำสั่งที่มีให้ใช้

| คำสั่ง | รายละเอียด |
| --- | --- |
| `npm run setup` | `prisma generate` + `db push` + seed ข้อมูลตัวอย่าง |
| `npm run dev` | รันเซิร์ฟเวอร์โหมดพัฒนา |
| `npm run build` / `npm start` | build และรันโหมด production |
| `npm run typecheck` | ตรวจสอบ TypeScript |
| `npm run db:reset` | ล้างฐานข้อมูลแล้ว seed ใหม่ทั้งหมด |
| `npm run db:studio` | เปิด Prisma Studio ดูฐานข้อมูล |

## บัญชีทดสอบ (Seed Data)

### ผู้ดูแลระบบ

| Username | Password | สิทธิ์ |
| --- | --- | --- |
| `admin` | `admin1234` | ผู้ดูแลระบบ (`admin`) เข้า `/admin/*` ได้ทั้งหมด |

### นักศึกษา (3 คน ต่างแผนกวิชา)

| รหัสนักศึกษา | เลขบัตรประชาชน (13 หลัก ใช้ตอนล็อกอิน) | ชื่อ–สกุล | แผนกวิชา |
| --- | --- | --- | --- |
| `6601100001` | `1103700012346` | นายธนกฤต สุขใจ | แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล |
| `6601100002` | `1509900123453` | นางสาวพิมพ์ชนก แก้วมณี | แผนกวิชาการบัญชี |
| `6601100003` | `1200500234562` | นายอนันต์ ชูเกียรติ | แผนกวิชาช่างไฟฟ้ากำลัง |

> บนหน้าจอและ API ระบบจะ **ปกปิดเลขบัตรประชาชนเป็น `x-xxxx-xxxxx-xx-x` เสมอ** และไม่ส่งเลขจริงกลับไปยังฝั่ง Client ทุกกรณี

## ฟีเจอร์หลัก

### ฝั่งนักศึกษา (`/books`, `/books/[id]`, `/my-borrows`, `/profile`)

- เข้าสู่ระบบด้วยรหัสนักศึกษา 10 หลัก + เลขบัตรประชาชน 13 หลัก (ตรวจกับฐานข้อมูลและสถานะบัญชี)
- ค้นหาหนังสือจากชื่อเรื่อง ผู้แต่ง หรือรหัสหนังสือ และกรองตามหมวดหมู่
- ดูรายละเอียดหนังสือ สถานะว่าง/หมด จำนวนคงเหลือ และส่งคำขอยืม
- ติดตามสถานะคำขอ วันครบกำหนด วันที่คืน และค่าปรับอัตโนมัติ (รวมประมาณการค่าปรับเมื่อเกินกำหนด)
- ดูข้อมูลส่วนตัว (เลขบัตรประชาชนถูกปกปิด) และออกจากระบบ

### ฝั่งผู้ดูแลระบบ (`/admin/*` — เฉพาะ `role === 'admin'`)

- `/admin/dashboard` — การ์ด KPI 4 ใบ (หนังสือในคลัง, คำขอรออนุมัติ, กำลังยืมอยู่, ค่าปรับที่เรียกเก็บได้) + รายการเคลื่อนไหวล่าสุด + คำขอรออนุมัติ
- `/admin/borrows` — อนุมัติ / ปฏิเสธคำขอพร้อมเหตุผล / รับคืนพร้อมคำนวณค่าปรับ / บันทึกการยืมหน้าร้านด้วยรหัสนักศึกษา
- `/admin/books` — เพิ่ม แก้ไข ลบ และอัปเดตสต็อกหนังสือ (ป้องกันการตั้งจำนวนคงเหลือขัดแย้งกับเล่มที่กำลังยืม)
- `/admin/students` — เพิ่ม แก้ไข ลบ ระงับ/เปิดใช้งานบัญชีนักศึกษา
- `/admin/reports` — รายงานสรุปรายเดือน หนังสือยอดนิยม สถิติแยกหมวดหมู่ และรองรับการพิมพ์ A4 (`window.print()`)

## กติกาห้องสมุดที่บังคับใช้ในระบบ

- ยืมพร้อมกันสูงสุด **3 เล่ม/คน** (นับรวมคำขอที่อยู่ระหว่างรออนุมัติ)
- ระยะเวลายืม **7 วัน** นับจากวันที่ผู้ดูแลระบบอนุมัติ
- ค่าปรับคืนช้า **5 บาท/เล่ม/วัน** คิดตามจำนวนวันตามปฏิทินไทย (`Asia/Bangkok`) ที่คืนเกินกำหนด
- หนังสือต้องมี `available_qty > 0` จึงจะยืมได้
- อนุมัติคำขอ: เปลี่ยนสถานะเป็น `borrowed` และลด `available_qty` 1 ภายใน Transaction เดียว
- รับคืน: เปลี่ยนสถานะเป็น `returned` บันทึก `returned_at` เพิ่ม `available_qty` 1 และคำนวณค่าปรับ
- รายการที่เลยกำหนดจะถูกปรับเป็น `overdue` อัตโนมัติเมื่อมีการเรียกดูข้อมูล
- ห้ามลบหนังสือหรือนักศึกษาที่มีประวัติการยืม–คืน (คืน HTTP 409 พร้อมข้อความภาษาไทย)

## โครงสร้างโปรเจกต์โดยย่อ

```
prisma/
  schema.prisma        โมเดล User / Book / BorrowRecord (SQLite)
  seed.ts              ข้อมูลตัวอย่าง 12 เล่ม / 3 นักศึกษา / 1 ผู้ดูแลระบบ / 21 รายการยืม–คืน
public/covers/         ปกรูปเล่มตัวอย่าง (SVG)
src/
  middleware.ts        ป้องกันเส้นทาง /admin/* และหน้าที่ต้องล็อกอิน
  app/
    login/             หน้าเข้าสู่ระบบ 2 แท็บ
    (student)/         books, books/[id], my-borrows, profile
    admin/             dashboard, borrows, books, students, reports
    api/               auth, student/borrows, admin/borrows, admin/books, admin/students, admin/upload
  components/          UI components (Toast, ConfirmDialog, Modal, Navbar, Sidebar, StudentsManager, BooksManager, BorrowsManager ฯลฯ)
  lib/                 prisma, auth, session, api, borrow-actions, borrow-service, borrow-server, queries, serializers, validation, date, mask, constants ฯลฯ
```

## สรุป API (Route Handlers)

| Method & Path | สิทธิ์ | รายละเอียด |
| --- | --- | --- |
| `POST /api/auth/login` | สาธารณะ | body `{type:"student",studentId,nationalId}` หรือ `{type:"admin",username,password}` → `{ok,role,redirectTo}` + ตั้ง Cookie |
| `POST /api/auth/logout` | ผู้ใช้ที่ล็อกอิน | ล้าง Cookie เซสชัน |
| `GET /api/auth/me` | ผู้ใช้ที่ล็อกอิน | ข้อมูลผู้ใช้ปัจจุบัน (เลขบัตรประชาชนส่งกลับเป็น `x-xxxx-xxxxx-xx-x` เท่านั้น) |
| `POST /api/student/borrows` | นักศึกษา | ส่งคำขอยืมหนังสือ (ตรวจโควตา 3 เล่มและสต็อก) |
| `GET /api/admin/borrows` | ผู้ดูแลระบบ | รายการยืม–คืนทั้งหมด |
| `POST /api/admin/borrows` | ผู้ดูแลระบบ | บันทึกการยืมหน้าเคาน์เตอร์ (`studentId`, `bookId`, `note?`) |
| `PATCH /api/admin/borrows/[id]` | ผู้ดูแลระบบ | body `{action:"approve"\|"reject"\|"return", note?}` (มี route เดิม `/approve`, `/reject`, `/return` รองรับด้วย) |
| `GET /api/admin/books`, `POST /api/admin/books` | ผู้ดูแลระบบ | รายการหนังสือ / เพิ่มหนังสือ |
| `PATCH /api/admin/books/[id]`, `DELETE /api/admin/books/[id]` | ผู้ดูแลระบบ | แก้ไข / ลบหนังสือ (ลบไม่ได้หากมีประวัติยืม) |
| `GET /api/admin/students`, `POST /api/admin/students` | ผู้ดูแลระบบ | รายการนักศึกษา (Mask เลขบัตร) / เพิ่มนักศึกษา |
| `PATCH /api/admin/students/[id]`, `DELETE /api/admin/students/[id]` | ผู้ดูแลระบบ | แก้ไข / ระงับ–เปิดใช้งาน (`{isActive}`) / ลบนักศึกษา (ลบไม่ได้หากมีประวัติยืม) |
| `POST /api/admin/upload` | ผู้ดูแลระบบ | อัปโหลดรูปปก (JPG/PNG/WEBP/GIF ≤ 2 MB) ไปที่ `public/uploads/covers/` |

## หมายเหตุด้านความปลอดภัย

- รหัสผ่านผู้ดูแลระบบเก็บเป็น hash (`bcryptjs`) เท่านั้น
- Cookie เซสชันเป็น `HttpOnly`, `SameSite=Lax` และ `Secure` เมื่อใช้งานผ่าน HTTPS
- ทุก API ตรวจสอบเซสชันและสิทธิ์กับฐานข้อมูลทุกครั้งก่อนทำงาน และใช้ Prisma Parameterized Queries
- ไม่มีข้อมูลเลขบัตรประชาชนจริงหลุดใน HTML หรือ JSON Response ของหน้าจอและ API ใด ๆ
