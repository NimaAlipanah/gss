"use client";
import { useApi } from "@/lib/use-api";
import { ErrorBox, FaDate, Loading } from "@/components/ui";

export default function HealthPage() {
  const health = useApi<{ status: string; database: string }>("/api/health/ready");
  const errors = useApi<{ id: string; source: string; message: string; createdAt: string }[]>("/api/admin/errors");
  return (
    <>
      <div className="page-head"><div><h2>سلامت سامانه</h2><p>قطع گزارش‌گیری، ثبت استعلام را متوقف نمی‌کند.</p></div></div>
      {health.loading ? <Loading /> : null}
      {health.error ? <ErrorBox message={health.error} /> : null}
      {health.data ? <div className="banner good">پایگاه {health.data.database} · وضعیت {health.data.status}</div> : null}
      {errors.loading ? null : errors.error ? <ErrorBox message={errors.error} /> : (
        <div className="card">
          <h3>دفتر خطا</h3>
          {errors.data?.length ? errors.data.map((item) => (
            <p key={item.id}>{item.source}: {item.message} · <FaDate value={item.createdAt} time /></p>
          )) : <p>خطای بازی در دفتر نیست.</p>}
        </div>
      )}
    </>
  );
}
