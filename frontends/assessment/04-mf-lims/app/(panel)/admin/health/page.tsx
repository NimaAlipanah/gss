"use client";

import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, FaDate, Loading } from "@/components/ui";

type HealthReady = { status: string; database: string; uploads?: string };
type ErrorRow = { id: string; source: string; message: string; createdAt: string };

function labelUp(value: string | undefined): { ok: boolean; text: string } {
  const v = (value ?? "").toLowerCase();
  const ok = v === "ok" || v === "up";
  return { ok, text: ok ? "سالم" : value || "نامشخص" };
}

const SOURCE_FA: Record<string, string> = {
  api: "API",
  pargar: "پرگار",
};

export default function HealthPage() {
  const health = useApi<HealthReady>("/api/health/ready");
  const errors = useApi<ErrorRow[]>("/api/admin/errors");

  if (health.loading && !health.data) return <Loading />;

  const service = labelUp(health.data?.status);
  const database = labelUp(health.data?.database);
  const uploads = labelUp(health.data?.uploads);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>سلامت و خطاها</h2>
          <p>وضعیت سرویس و آخرین رخدادهای ثبت‌شده در دفتر خطا.</p>
        </div>
      </div>

      {health.error ? <ErrorBox message={health.error} onRetry={health.reload} /> : null}

      {health.data ? (
        <div className="grid three" style={{ marginBottom: 16 }}>
          <article className="card kpi">
            <div className={`num ${service.ok ? "trend up" : "trend down"}`}>{service.text}</div>
            <div className="lbl">سرویس</div>
          </article>
          <article className="card kpi">
            <div className={`num ${database.ok ? "trend up" : "trend down"}`}>{database.text}</div>
            <div className="lbl">پایگاه داده</div>
          </article>
          <article className="card kpi">
            <div className={`num ${uploads.ok ? "trend up" : "trend down"}`}>{uploads.text}</div>
            <div className="lbl">آپلود فایل</div>
          </article>
        </div>
      ) : null}

      <div className="card table-wrap">
        <div className="page-head" style={{ marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0 }}>دفتر خطا</h3>
            <p style={{ margin: "4px 0 0" }}>۵۰ رخداد اخیر · خطاهای کسب‌وکاری معمولی اینجا نیستند.</p>
          </div>
        </div>
        {errors.loading && !errors.data ? <Loading label="دفتر خطا" /> : null}
        {errors.error ? <ErrorBox message={errors.error} onRetry={errors.reload} /> : null}
        {!errors.loading && !errors.error && !errors.data?.length ? (
          <Empty title="دفتر خالی است" text="خطای سیستمی یا پرگارِ ثبت‌شده‌ای نیست." />
        ) : null}
        {errors.data?.length ? (
          <table className="responsive">
            <thead>
              <tr>
                <th>منبع</th>
                <th>پیام</th>
                <th>زمان</th>
              </tr>
            </thead>
            <tbody>
              {errors.data.map((item) => (
                <tr key={item.id}>
                  <td data-label="منبع">
                    <span className={`badge ${item.source === "pargar" ? "sla-red" : ""}`}>
                      {SOURCE_FA[item.source] ?? item.source}
                    </span>
                  </td>
                  <td data-label="پیام">{item.message}</td>
                  <td data-label="زمان">
                    <FaDate value={item.createdAt} time />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </>
  );
}
