"use client";

import { Download, KeyRound, Save, ShieldCheck, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "@/components/Toast";

type Settings = {
  maxBorrowBooks: number;
  borrowDays: number;
  finePerDay: number;
  blockOnUnpaidFine: boolean;
  blockOnOverdue: boolean;
};

type Staff = { id: number; username: string | null; fullName: string; isActive: boolean; createdAt: string };

export function SettingsManager({ initialSettings }: { initialSettings: Settings }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("rules");
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [staff, setStaff] = useState<Staff[]>([]);
  const [staffForm, setStaffForm] = useState({ username: "", password: "", fullName: "" });

  useEffect(() => {
    if (tab === "staff") {
      fetch("/api/admin/staff").then((r) => r.json()).then((d) => setStaff(d.staff ?? [])).catch(() => {});
    }
  }, [tab]);

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast("บันทึกกติกาห้องสมุดเรียบร้อยแล้ว", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ", "error");
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/admin/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setCurrentPassword("");
      setNewPassword("");
      toast(data.message, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ", "error");
    } finally {
      setBusy(false);
    }
  }

  async function createStaff(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(staffForm),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setStaff((current) => [...current, data.staff]);
      setStaffForm({ username: "", password: "", fullName: "" });
      toast("เพิ่มบัญชีเจ้าหน้าที่เรียบร้อยแล้ว", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "เพิ่มบัญชีไม่สำเร็จ", "error");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStaff(id: number, isActive: boolean) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setStaff((current) => current.map((item) => item.id === id ? { ...item, isActive } : item));
      toast(isActive ? "เปิดใช้งานบัญชีแล้ว" : "ปิดใช้งานบัญชีแล้ว", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "ปรับสถานะไม่สำเร็จ", "error");
    } finally {
      setBusy(false);
    }
  }

  async function downloadBackup() {
    window.location.assign("/api/admin/backup");
  }

  const tabs = [
    { key: "rules", label: "กติกาห้องสมุด" },
    { key: "password", label: "เปลี่ยนรหัสผ่าน" },
    { key: "staff", label: "บัญชีเจ้าหน้าที่" },
    { key: "backup", label: "สำรองข้อมูล" },
  ];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">ตั้งค่าระบบ</h1>
        <p className="page-subtitle">กำหนดกติกาการยืม บัญชีเจ้าหน้าที่ รหัสผ่าน และสำรองฐานข้อมูล</p>
      </header>
      <nav className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-2 shadow-card">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold transition ${tab === item.key ? "bg-primary text-white shadow-maroon" : "text-ink-muted hover:bg-primary-soft hover:text-primary"}`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "rules" ? (
        <form onSubmit={saveSettings} className="card space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { key: "maxBorrowBooks" as const, label: "ยืมพร้อมกันสูงสุด", suffix: "เล่ม" },
              { key: "borrowDays" as const, label: "ระยะเวลายืม", suffix: "วัน" },
              { key: "finePerDay" as const, label: "ค่าปรับ", suffix: "บาท/วัน" },
            ].map((field) => (
              <label key={field.key} className="label">
                {field.label}
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    className="input tabular-nums"
                    value={settings[field.key]}
                    onChange={(event) => setSettings((current) => ({ ...current, [field.key]: Number(event.target.value) }))}
                  />
                  <span className="shrink-0 text-xs text-ink-muted">{field.suffix}</span>
                </div>
              </label>
            ))}
          </div>
          <label className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-stone-50/70 px-4 py-3">
            <span><span className="block text-sm font-semibold">ระงับหากมีค่าปรับค้างชำระ</span><span className="text-xs text-ink-muted">ไม่อนุมัติหรือบันทึกการยืมเพิ่มจนชำระหรือยกเว้น</span></span>
            <input type="checkbox" checked={settings.blockOnUnpaidFine} onChange={(event) => setSettings((current) => ({ ...current, blockOnUnpaidFine: event.target.checked }))} />
          </label>
          <label className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-stone-50/70 px-4 py-3">
            <span><span className="block text-sm font-semibold">ระงับหากมีหนังสือเกินกำหนด</span><span className="text-xs text-ink-muted">ไม่อนุมัติการยืมซ้ำจนกว่าจะคืนหนังสือเกินกำหนด</span></span>
            <input type="checkbox" checked={settings.blockOnOverdue} onChange={(event) => setSettings((current) => ({ ...current, blockOnOverdue: event.target.checked }))} />
          </label>
          <button type="submit" disabled={busy} className="btn-primary"><Save className="h-4 w-4" />บันทึกการตั้งค่า</button>
        </form>
      ) : null}

      {tab === "password" ? (
        <form onSubmit={submitPassword} className="card max-w-xl space-y-4 p-5 sm:p-6">
          <label className="label">รหัสผ่านเดิม<input type="password" className="input mt-1.5" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
          <label className="label">รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)<input type="password" className="input mt-1.5" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <button type="submit" disabled={busy} className="btn-primary"><KeyRound className="h-4 w-4" />เปลี่ยนรหัสผ่าน</button>
        </form>
      ) : null}

      {tab === "staff" ? (
        <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          <form onSubmit={createStaff} className="card space-y-3 p-5">
            <h2 className="font-display text-base font-semibold">เพิ่มบัญชีเจ้าหน้าที่</h2>
            <input className="input" placeholder="ชื่อ-สกุล" value={staffForm.fullName} onChange={(event) => setStaffForm((v) => ({ ...v, fullName: event.target.value }))} />
            <input className="input" placeholder="Username" value={staffForm.username} onChange={(event) => setStaffForm((v) => ({ ...v, username: event.target.value }))} />
            <input type="password" className="input" placeholder="รหัสผ่านอย่างน้อย 8 ตัว" value={staffForm.password} onChange={(event) => setStaffForm((v) => ({ ...v, password: event.target.value }))} />
            <button type="submit" disabled={busy} className="btn-primary w-full"><UserPlus className="h-4 w-4" />เพิ่มบัญชี</button>
          </form>
          <div className="card overflow-hidden">
            {staff.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 border-b border-stone-200/70 px-4 py-3 last:border-b-0">
                <div><p className="font-semibold">{item.fullName}</p><p className="text-xs text-ink-muted tabular-nums">@{item.username}</p></div>
                <button type="button" disabled={busy} onClick={() => toggleStaff(item.id, !item.isActive)} className={`rounded-xl border px-3 py-2 text-xs font-semibold ${item.isActive ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{item.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "backup" ? (
        <div className="card max-w-xl p-5 sm:p-6">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <h2 className="mt-3 font-display text-lg font-semibold">สำรองฐานข้อมูล SQLite</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">ดาวน์โหลดไฟล์ฐานข้อมูลเพื่อเก็บสำรองตามวันเวลาปัจจุบัน</p>
          <button type="button" onClick={downloadBackup} className="btn-primary mt-4"><Download className="h-4 w-4" />ดาวน์โหลดไฟล์สำรอง</button>
        </div>
      ) : null}
    </div>
  );
}
