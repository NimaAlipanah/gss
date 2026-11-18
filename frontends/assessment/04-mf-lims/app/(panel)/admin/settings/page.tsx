"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { ErrorBox, Loading } from "@/components/ui";
import { Icon } from "@/components/icon";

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
  const router = useRouter();
  const [data, setData] = useState<Settings | null>(null);
  const [baseline, setBaseline] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api<Settings>("/api/admin/settings")
      .then((next) => {
        setData(next);
        setBaseline(next);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (!data) return error ? <ErrorBox message={error} /> : <Loading />;

  const encLabel = data.encryption === "default-dev-key" ? "کلید توسعه" : "پیکربندی‌شده";

  return (
    <form
      className="ss-page"
      onChange={() => setSaved(false)}
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        setSaved(false);
        try {
          const updated = await api<Settings>("/api/admin/settings", {
            method: "PUT",
            body: JSON.stringify(data),
          });
          const next = { ...updated, encryption: data.encryption };
          setData(next);
          setBaseline(next);
          setSaved(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "ذخیره تنظیمات انجام نشد.");
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="page-head">
        <div>
          <h2>تنظیمات سامانه</h2>
          <p>مهلت‌ها، ارسال پرگار، کانال‌های اعلان و امنیت داده</p>
        </div>
        <div className="ss-actions">
          <button
            className="ss-btn-secondary"
            type="button"
            disabled={saving}
            onClick={() => {
              if (baseline) setData(baseline);
              setSaved(false);
              setError(null);
              router.back();
            }}
          >
            انصراف
          </button>
          <button className="ss-btn-primary" type="submit" disabled={saving}>
            {saving ? "در حال ذخیره" : "ذخیره تنظیمات"}
          </button>
        </div>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {saved ? <div className="banner good" role="status">ذخیره شد.</div> : null}

      <fieldset className="ss-bento" disabled={saving}>
        <section className="ss-tile ss-tile-l">
          <div className="ss-tile-head">
            <span className="ss-tile-badge" aria-hidden>
              <Icon name="pulse" />
            </span>
            <div>
              <h3>زمان‌بندی و مهلت‌ها</h3>
              <p>مهلت گام، کل پرونده، یادآوری و نشست</p>
            </div>
          </div>
          <div className="ss-fields">
            <div className="ss-field">
              <label htmlFor="step">مهلت هر گام (ساعت)</label>
              <input
                id="step"
                type="number"
                min={1}
                max={240}
                required
                value={data.stepHours}
                onChange={(e) => setData({ ...data, stepHours: Number(e.target.value) })}
              />
            </div>
            <div className="ss-field">
              <label htmlFor="days">مهلت کل (روز تقویمی)</label>
              <input
                id="days"
                type="number"
                min={1}
                max={365}
                required
                value={data.totalDays}
                onChange={(e) => setData({ ...data, totalDays: Number(e.target.value) })}
              />
            </div>
            <div className="ss-field">
              <label htmlFor="rem">حداکثر یادآوری</label>
              <input
                id="rem"
                type="number"
                min={1}
                max={10}
                required
                value={data.maxReminders}
                onChange={(e) => setData({ ...data, maxReminders: Number(e.target.value) })}
              />
            </div>
            <div className="ss-field">
              <label htmlFor="idle">مهلت نشست بدون فعالیت (دقیقه)</label>
              <input
                id="idle"
                type="number"
                min={5}
                max={240}
                required
                value={data.idleMinutes}
                onChange={(e) => setData({ ...data, idleMinutes: Number(e.target.value) })}
              />
            </div>
          </div>
        </section>

        <section className="ss-tile ss-tile-m">
          <div className="ss-tile-head">
            <span className="ss-tile-badge" aria-hidden>
              <Icon name="send" />
            </span>
            <div>
              <h3>ارسال به پرگار</h3>
              <p>زمان همگام‌سازی نامه</p>
            </div>
          </div>
          <div className="ss-field">
            <label htmlFor="pargar">زمان ارسال به پرگار</label>
            <select
              id="pargar"
              value={data.pargarMode}
              onChange={(e) => setData({ ...data, pargarMode: e.target.value as Settings["pargarMode"] })}
            >
              <option value="APPROVAL">پس از تأیید مدیرکل</option>
              <option value="REGISTRATION">پس از ثبت</option>
              <option value="OFF">غیرفعال</option>
            </select>
          </div>
        </section>

        <section className="ss-tile ss-tile-w">
          <div className="ss-tile-head">
            <span className="ss-tile-badge" aria-hidden>
              <Icon name="bell" />
            </span>
            <div>
              <h3>کانال‌های اعلان</h3>
              <p>مسیرهای اطلاع‌رسانی به کاربر</p>
            </div>
          </div>
          <div className="ss-chips" role="group" aria-label="کانال‌های اعلان">
            {Object.entries(CHANNELS).map(([channel, label]) => {
              const on = data.channels.includes(channel);
              return (
                <label key={channel} className={`ss-chip${on ? " is-on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={channel === "IN_APP"}
                    onChange={(e) => {
                      const channels = e.target.checked
                        ? [...data.channels, channel]
                        : data.channels.filter((item) => item !== channel);
                      setData({ ...data, channels });
                    }}
                  />
                  {label}
                </label>
              );
            })}
          </div>
        </section>

        <section className="ss-tile ss-tile-s">
          <div className="ss-tile-head">
            <span className="ss-tile-badge ss-tile-badge-gold" aria-hidden>
              <Icon name="shield" />
            </span>
            <div>
              <h3>امنیت داده</h3>
              <p>رمزنگاری ستون‌های حساس: {encLabel}</p>
            </div>
          </div>
        </section>
      </fieldset>
    </form>
  );
}
