---
name: ui-micro-interactions
description: สกิลเพิ่มลูกเล่นแอนิเมชันและ Micro-interactions ให้ Web App ระบบยืม-คืนหนังสือ (Next.js 15 + React 19 + Tailwind CSS 3) เน้นความลื่นไหล หรูหรา เข้ากับโทนสีเลือดหมูของวิทยาลัยการอาชีพกันตัง โดยไม่ต้องลงไลบรารีหนักๆ ที่เสี่ยงชนกับ React 19
---

# Skill: UI Micro-Interactions & Delightful Polish

ใช้สกิลนี้เมื่อต้องการเพิ่ม **ลูกเล่น (Micro-interactions & Animations)** ให้หน้าเว็บดูมีชีวิตชีวา ลื่นไหล และน่าประทับใจตอนนำเสนอโครงงาน โดยยังคงความเร็วและความอ่านง่ายของระบบ

## 1. กฎหลักด้านประสิทธิภาพและเทคโนโลยี (React 19 + Tailwind Safe)
- **ใช้ CSS / Tailwind CSS + SVG + React Hooks เป็นหลัก** เพื่อหลีกเลี่ยงปัญหา Peer Dependency กับ React 19 และไม่เพิ่มขนาด Bundle โดยไม่จำเป็น
- **Animate เฉพาะ `transform` และ `opacity`** (GPU-accelerated) ห้าม Animate `width`, `height`, `top`, `left` บนรายการยาวๆ
- **ความเร็วที่พอดี:** ปุ่ม/Hover ใช้ `150ms–200ms`, การ์ด/Modal ใช้ `250ms–300ms`, Count-up ตัวเลขใช้ `600ms–800ms`
- **Accessibility:** รองรับ `motion-reduce:transition-none motion-reduce:animate-none` เสมอ

## 2. ชุดลูกเล่นแนะนำสำหรับระบบยืม-คืนหนังสือ (เลือกใช้ตามหน้า)

### 2.1 หน้าแดชบอร์ดผู้ดูแลระบบ (`/admin/dashboard`)
- **KPI Count-Up:** สร้าง Hook `useCountUp(target, duration)` ให้ตัวเลขบนการ์ด KPI 4 ใบวิ่งขึ้นแบบ Ease-out ตอนเปิดหน้า
- **Pulse Indicator:** จุดสีส้ม/แดงกะพริบเบาๆ (`animate-ping` + dot) บน Badge **"คำขอรออนุมัติ"** และ **"เกินกำหนดคืน"** เพื่อดึงสายตา
- **Interactive Bar Chart Hover:** เมื่อเอาเมาส์ชี้แท่งกราฟ 7 วัน ให้แท่งกราฟสว่างขึ้นพร้อม Tooltip ลอยแสดงตัวเลขยืม/คืนของวันนั้นแบบนุ่มนวล
- **Quick Action Row Exit:** เมื่อกด **"อนุมัติ"** หรือ **"ปฏิเสธ"** ในกล่องคำขอรออนุมัติ ให้แถวนั้นแสดงติ๊กถูกสั้นๆ แล้วค่อยๆ Fade-out + หดความสูงหายไปอย่างนุ่มนวล (Optimistic UI feel)

### 2.2 หน้าคลังหนังสือฝั่งนักศึกษา (`/books`, `/books/[id]`)
- **Book Card Lift & Cover Zoom:** เมื่อ Hover การ์ดหนังสือ ให้การ์ดยกตัวขึ้น (`hover:-translate-y-1.5`), ขอบเปลี่ยนเป็นสีเลือดหมูจางๆ (`hover:border-[#7B112C]/30`), เงาชัดขึ้น และรูปปกซูมช้าๆ (`group-hover:scale-105 transition-transform duration-300`)
- **Staggered Fade-In:** รายการการ์ดหนังสือค่อยๆ ปรากฏไล่ลำดับทีละใบ (`animation-delay: index * 40ms`)
- **Sliding Category Filter Pill:** แท็บเลือกหมวดหมู่มีไฮไลต์และ Transition นุ่มๆ เวลาสลับหมวด

### 2.3 ลูกเล่นระดับทั้งระบบ (Global Interactions)
- **Command Palette (`Ctrl+K` / `⌘+K`):** กดคีย์ลัดเพื่อเปิด Modal ค้นหาด่วนแบบ Blur พื้นหลัง ค้นหาได้ทั้งหนังสือ, รหัสนักศึกษา และทางลัดไปหน้าต่างๆ
- **Rich Toast Notification:** Toast มุมขวาบนมีไอคอนสถานะ, สไลด์เข้า-ออกนุ่มนวล และมีแถบ Progress Bar ด้านล่างวิ่งลดลงจนปิดตัวเอง
- **Skeleton Shimmer Loading:** ใช้ Skeleton สีเทาอมชมพูอ่อน (`animate-pulse`) รูปทรงเดียวกับการ์ด/ตาราง ระหว่างรอ API แทนคำว่า "กำลังโหลด..."
- **SVG Checkmark Draw Animation:** เมื่อส่งคำขอยืมหรือรับคืนหนังสือสำเร็จ แสดงไอคอนติ๊กถูกที่ค่อยๆ วาดเส้น (`stroke-dashoffset`) ภายใน 350ms
- **Button Tactile Feedback:** ทุกปุ่มหลักใส่ `active:scale-[0.98] transition-all` ให้ความรู้สึกเหมือนกดปุ่มจริง พร้อมสถานะ Loading Spinner กันกดซ้ำ

## 3. โทนสีของลูกเล่น (สอดคล้องกับ `ui-ux.md`)
- **Glow / Focus Ring:** ใช้ `focus:ring-2 focus:ring-[#7B112C]/25 focus:border-[#7B112C]`
- **Hover Tint:** ใช้พื้นหลัง `#F9ECEF` (ชมพูเลือดหมูอ่อนมาก) และเส้นเน้นสีทอง `#C59B27`
- **Glass Overlay (Modal / Command Palette):** ใช้ `bg-black/35 backdrop-blur-sm`

## 4. รายการตรวจสอบก่อนส่งงาน
- [ ] รัน `npm run typecheck` และ `npm run build` ผ่านโดยไม่มี Error
- [ ] แอนิเมชันลื่นไม่กระตุกทั้งบนเดสก์ท็อปและมือถือ
- [ ] ไม่กระทบการทำงานของระบบล็อกอิน, RBAC และสต็อกหนังสือเดิม
