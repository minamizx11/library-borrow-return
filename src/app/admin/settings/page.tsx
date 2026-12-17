import type { Metadata } from "next";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { getLibrarySettings } from "@/lib/settings";

export const metadata: Metadata = { title: "ตั้งค่าระบบ" };

export default async function AdminSettingsPage() {
  const settings = await getLibrarySettings();
  return <SettingsManager initialSettings={settings} />;
}
