import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ระบบยืม–คืนหนังสือ | ห้องสมุดวิทยาลัยการอาชีพกันตัง",
    template: "%s | ห้องสมุดวิทยาลัยการอาชีพกันตัง",
  },
  description:
    "ระบบยืม–คืนหนังสือห้องสมุดออนไลน์ วิทยาลัยการอาชีพกันตัง อำเภอกันตัง จังหวัดตรัง รองรับการเข้าสู่ระบบนักศึกษาและผู้ดูแลระบบ ค้นหาหนังสือ ยืม–คืน และรายงานสรุป",
  applicationName: "Kantang Library System",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#7C192E",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        {/* ใช้ธีมที่บันทึกไว้ก่อนวาดหน้า เพื่อไม่ให้จอกระพริบเมื่อสลับ Light / Dark Mode */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{if(localStorage.getItem('kantang-theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();",
          }}
        />
        {/* ใช้ธีมสีเสริมที่บันทึกไว้ก่อนวาดหน้า เพื่อไม่ให้สีกระพริบตอนรีเฟรช */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('kantang-accent');if(t){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();",
          }}
        />
      </head>
      <body className={`${notoSansThai.variable} min-h-screen bg-canvas font-sans text-ink antialiased`}>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
