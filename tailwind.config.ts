import type { Config } from "tailwindcss";

/**
 * ชุดสีอัตลักษณ์วิทยาลัยการอาชีพกันตัง (อ้างอิง ui-ux.md)
 * - primary : สีเลือดหมู #7B112C
 * - accent  : สีทองสถาบัน #C59B27
 * - bg      : พื้นหลังขาวนวล #FAF8F9
 *
 * ค่าสีทั้งหมดอ้างอิงตัวแปร CSS (กำหนดใน globals.css) เพื่อให้สลับ Light / Dark Mode ได้ทันที
 */
const token = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: token("--c-primary"),
          hover: token("--c-primary-hover"),
          deep: token("--c-primary-deep"),
          soft: token("--c-primary-soft"),
          light: token("--c-primary-light"),
        },
        accent: {
          DEFAULT: token("--c-accent"),
          soft: token("--c-accent-soft"),
          dark: token("--c-accent-dark"),
        },
        surface: token("--c-surface"),
        canvas: token("--c-canvas"),
        line: token("--c-line"),
        espresso: "#0B0604",
        walnut: "#5B3B23",
        burnished: "#9C6326",
        antique: "#BC904F",
        parchment: "#D3C4B4",
        sage: "#77897F",
        ink: {
          DEFAULT: token("--c-ink"),
          muted: token("--c-ink-muted"),
          faint: token("--c-ink-faint"),
        },
        status: {
          green: token("--c-status-green"),
          greenText: token("--c-status-green-text"),
          amber: token("--c-status-amber"),
          amberText: token("--c-status-amber-text"),
          blue: token("--c-status-blue"),
          blueText: token("--c-status-blue-text"),
          red: token("--c-status-red"),
          redText: token("--c-status-red-text"),
          gray: token("--c-status-gray"),
          grayText: token("--c-status-gray-text"),
        },
      },
      fontFamily: {
        sans: ["var(--font-noto-thai)", "Tahoma", "sans-serif"],
        display: ["var(--font-noto-thai)", "Tahoma", "sans-serif"],
      },
      borderRadius: {
        xl: "12px",
      },
      boxShadow: {
        card: "0 2px 12px rgba(31, 23, 25, 0.04)",
        lift: "0 10px 24px rgba(31, 23, 25, 0.08)",
        soft: "0 1px 6px rgba(31, 23, 25, 0.035)",
        maroon: "0 8px 18px -10px rgba(124, 25, 46, 0.42)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "translateY(8px) scale(0.97)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "toast-in": {
          "0%": { opacity: "0", transform: "translateX(20px) scale(0.96)" },
          "100%": { opacity: "1", transform: "translateX(0) scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 0.25s ease-out both",
        "scale-in": "scale-in 0.25s cubic-bezier(0.22, 1, 0.36, 1) both",
        "toast-in": "toast-in 0.3s cubic-bezier(0.22, 1, 0.36, 1) both",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
