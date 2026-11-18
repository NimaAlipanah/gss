"use client";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { api } from "@/lib/api";
import { splitNotifBody } from "@/lib/notifBody";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, FaDate, FaNum, Loading } from "@/components/ui";

export default function NotificationsPage() {
  const data = useApi<{ unread: number; items: { id: string; title: string; body: string; sentAt: string; readAt: string | null }[] }>("/api/notifications");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function markRead() {
    setPending(true);
    setError(null);
    try {
      await api("/api/notifications/read-all", { method: "POST" });
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "به‌روزرسانی اعلان‌ها انجام نشد.");
    } finally {
      setPending(false);
    }
  }
  if (data.loading && !data.data) return <Loading />;
  if (data.error || !data.data) return <ErrorBox message={data.error || "خطا"} onRetry={data.reload} />;
  return (
    <>
      <div className="page-head">
        <div><h2>اعلان‌ها</h2><p><FaNum value={data.data.unread} /> اعلان خوانده‌نشده</p></div>
        <button className="btn small secondary" disabled={pending || !data.data.unread} onClick={() => void markRead()}><Icon name="check" /> علامت‌گذاری همه به‌عنوان خوانده‌شده</button>
      </div>
      {error && <ErrorBox message={error} />}
      {data.data.items.length === 0 ? <Empty title="اعلانی نیست" text="رویدادهای پرونده اینجا می‌آید." /> : data.data.items.map((item) => {
        const { text, reminder } = splitNotifBody(item.body ?? "");
        return (
          <article key={item.id} className={`card notification-card ${item.readAt ? "" : "unread"}`}>
            <h3><Icon name="bell" /> {item.title}</h3>
            {text ? <p>{text}</p> : null}
            <div className="notif-item-meta">
              <div className="hint"><FaDate value={item.sentAt} time /></div>
              {reminder ? <span className="notif-reminder-chip" role="status">{reminder}</span> : null}
            </div>
          </article>
        );
      })}
    </>
  );
}
