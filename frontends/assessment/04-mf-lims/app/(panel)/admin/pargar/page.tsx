"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, Loading } from "@/components/ui";

const STATUS = {
  PENDING: "در صف", SENT: "ارسال‌شده", FAILED: "خطای ارسال", CANCELLED: "لغوشده",
} as const;

export default function PargarPage() {
  const data = useApi<{ id: string; status: string; letterNo: string | null; lastError: string | null; inquiry: { trackingCode: string } | null }[]>("/api/pargar/messages");
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function retry(id: string) {
    setRetrying(true);
    setError(null);
    try {
      await api(`/api/pargar/messages/${id}/retry`, { method: "POST" });
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تلاش مجدد انجام نشد.");
    } finally {
      setRetrying(false);
    }
  }
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <ErrorBox message={data.error || "خطا"} onRetry={data.reload} />;
  return (
    <>
      <div className="page-head"><div><h2>یکپارچگی پرگار</h2><p>ارسال واقعی انجام نمی‌شود. صف، خطا و تلاش مجدد شبیه‌سازی شده است.</p></div></div>
      {error && <ErrorBox message={error} />}
      {data.data.length === 0 ? <Empty title="پیامی در صف نیست" text="پس از تأیید مدیرکل، نامه در این صف قرار می‌گیرد." /> : (
        <div className="card table-wrap">
          <table className="responsive">
            <thead><tr><th>پرونده</th><th>وضعیت</th><th>شماره</th><th>خطا</th><th>اقدام</th></tr></thead>
            <tbody>
              {data.data.map((item) => (
                <tr key={item.id}>
                  <td data-label="پرونده"><bdi className="tracking-id">{item.inquiry?.trackingCode || "—"}</bdi></td>
                  <td data-label="وضعیت"><span className={`badge ${item.status === "FAILED" ? "sla-red" : item.status === "SENT" ? "sla-ok" : ""}`}>{STATUS[item.status as keyof typeof STATUS] ?? item.status}</span></td>
                  <td data-label="شماره"><bdi>{item.letterNo || "—"}</bdi></td>
                  <td data-label="خطا">{item.lastError || "—"}</td>
                  <td data-label="اقدام">{item.status === "FAILED" ? <button className="btn small secondary pargar-retry" disabled={retrying} onClick={() => void retry(item.id)}>ارسال مجدد</button> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
