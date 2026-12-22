import { redirect } from "next/navigation";
import { NotificationsClient } from "@/components/student/NotificationsClient";
import { getCurrentUser } from "@/lib/auth";
import { getStudentNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "การแจ้งเตือน | ห้องสมุดวิทยาลัยการอาชีพกันตัง",
};

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "student") redirect("/admin/dashboard");

  const data = await getStudentNotifications(user.id);
  return <NotificationsClient data={data} />;
}
