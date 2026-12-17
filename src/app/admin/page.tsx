import { redirect } from "next/navigation";

/** /admin → พาไปหน้าแดชบอร์ด */
export default function AdminIndexPage() {
  redirect("/admin/dashboard");
}
