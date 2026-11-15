"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ErrorBox, Loading } from "@/components/ui";

interface Settings {
  stepHours: number;
  totalDays: number;
  maxReminders: number;
  idleMinutes: number;
  pargarMode: "APPROVAL" | "REGISTRATION" | "OFF";
  channels: string[];
  maintenanceNote: string;
  encryption?: string;
}

const CHANNELS = { IN_APP: "درون‌سامانه", SMS: "پیامک", SHAD: "شاد", BALE: "بله", EMAIL: "ایمیل" };

export default function SettingsPage() {
  const [data, setData] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { api<Settings>("/api/admin/settings").then(setData).catch((err) => setError(err.message)); }, []);
  if (!data) return error ? <ErrorBox message={error} /> : <Loading />;
  return (
    <form className="card settings-card" onChange={() => setSaved(false)} onSubmit={async (e) => {
      e.preventDefault();
      setSaving(true);
      setError(null);
      setSaved(false);
      try {
        const updated = await api<Settings>("/api/admin/settings", { method: "PUT", body: JSON.stringify(data) });
        setData({ ...updated, encryption: data.encryption });
        setSaved(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "ذخیره تنظیمات انجام نشد.");
      } finally {
        setSaving(false);
      }
    }}>
      <div className="page-head"><h2>تنظیمات سامانه</h2></div>
      {error && <ErrorBox message={error} />}
      <fieldset className="action-fieldset" disabled={saving}>
      <div className="settings-fields">
      <div className="field"><label htmlFor="step">مهلت هر گام (ساعت)</label><input id="step" type="number" min={1} max={240} required value={data.stepHours} onChange={(e) => setData({ ...data, stepHours: Number(e.target.value) })} /></div>
      <div className="field"><label htmlFor="days">مهلت کل (روز تقویمی)</label><input id="days" type="number" min={1} max={365} required value={data.totalDays} onChange={(e) => setData({ ...data, totalDays: Number(e.target.value) })} /></div>
      <div className="field"><label htmlFor="rem">حداکثر یادآوری</label><input id="rem" type="number" min={1} max={10} required value={data.maxReminders} onChange={(e) => setData({ ...data, maxReminders: Number(e.target.value) })} /></div>
      <div className="field"><label htmlFor="idle">مهلت نشست بدون فعالیت (دقیقه)</label><input id="idle" type="number" min={5} max={240} required value={data.idleMinutes} onChange={(e) => setData({ ...data, idleMinutes: Number(e.target.value) })} /></div>
      <div className="field"><label htmlFor="pargar">زمان ارسال به پرگار</label>
        <select id="pargar" value={data.pargarMode} onChange={(e) => setData({ ...data, pargarMode: e.target.value as Settings["pargarMode"] })}>
          <option value="APPROVAL">پس از تأیید مدیرکل</option>
          <option value="REGISTRATION">پس از ثبت</option>
          <option value="OFF">غیرفعال</option>
        </select>
      </div>
      </div>
      <fieldset className="channel-options">
        <legend>کانال‌های اعلان</legend>
        {Object.entries(CHANNELS).map(([channel, label]) => (
          <label className="check" key={channel}>
            <input type="checkbox" checked={data.channels.includes(channel)} disabled={channel === "IN_APP"} onChange={(e) => {
              const channels = e.target.checked ? [...data.channels, channel] : data.channels.filter((item) => item !== channel);
              setData({ ...data, channels });
            }} /> {label}
          </label>
        ))}
      </fieldset>
      <p className="hint">رمزنگاری ستون‌های حساس: {data.encryption === "default-dev-key" ? "کلید توسعه" : "پیکربندی‌شده"}</p>
      {saved ? <div className="banner good" role="status">ذخیره شد.</div> : null}
      <button className="btn" type="submit">{saving ? "در حال ذخیره" : "ذخیره تنظیمات"}</button>
      </fieldset>
    </form>
  );
}
