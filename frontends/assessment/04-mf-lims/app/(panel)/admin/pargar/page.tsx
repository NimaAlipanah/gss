"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, Loading, PargarChip, TrackingCode } from "@/components/ui";

export default function PargarPage() {
  const data = useApi<{ id: string; status: string; letterNo: string | null; lastError: string | null; inquiry: { trackingCode: string } | null }[]>("/api/pargar/messages");
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function retry(id: string) {
    if (retryingId) return;
    setRetryingId(id);
    setError(null);
    try {
      await api(`/api/pargar/messages/${id}/retry`, { method: "POST" });
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تلاش مجدد انجام نشد.");
    } finally {
      setRetryingId(null);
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
                  <td data-label="پرونده">{item.inquiry?.trackingCode ? <TrackingCode value={item.inquiry.trackingCode} /> : "—"}</td>
                  <td data-label="وضعیت"><PargarChip status={item.status} letterNo={item.letterNo} /></td>
                  <td data-label="شماره"><bdi className="tabular">{item.letterNo || "—"}</bdi></td>
                  <td data-label="خطا">{item.lastError || "—"}</td>
                  <td data-label="اقدام">
                    {item.status === "FAILED" ? (
                      <button
                        className="btn small secondary pargar-retry"
                        disabled={retryingId !== null}
                        onClick={() => void retry(item.id)}
                      >
                        {retryingId === item.id ? <><span className="spinner" aria-hidden /> در حال ارسال…</> : "ارسال مجدد"}
                      </button>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
