"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CATEGORY_LABELS, INQUIRY_STATUSES, PROVINCES, STATUS_META, currentJalaliYear, toEnDigits, toFaDigits } from "@lims/shared";
import { ChartView, type Chart } from "@/components/charts";
import { Icon } from "@/components/icon";
import { Empty, ErrorBox, Loading, Pagination } from "@/components/ui";
import { downloadFile } from "@/lib/api";
import { useApi } from "@/lib/use-api";

function ReportBody() {
  const params = useParams<{ code: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [year, setYear] = useState(search.get("year") || String(currentJalaliYear()));
  const [status, setStatus] = useState(search.get("status") || "");
  const [province, setProvince] = useState(search.get("province") || "");
  const [tracking, setTracking] = useState(search.get("trackingCode") || "");
  const [exportError, setExportError] = useState<string | null>(null);
  const [category, setCategory] = useState(search.get("categoryCode") || "");
  const draftQuery = new URLSearchParams({
    year: toEnDigits(year).trim(),
    ...(status ? { status } : {}),
    ...(province ? { province } : {}),
    ...(tracking ? { trackingCode: tracking } : {}),
    ...(category ? { categoryCode: category } : {}),
  });
  const query = search.size ? search.toString() : new URLSearchParams({ year: String(currentJalaliYear()) }).toString();
  const report = useApi<{ title: string; chart: Chart | null; charts?: { title: string; chart: Chart }[]; columns: { key: string; label: string }[]; rows: Record<string, string | number | null>[]; summary: { count: number } }>(
    `/api/reports/${params.code}?${query}`,
  );

  function apply() {
    setPage(1);
    router.replace(`/reports/${params.code}?${draftQuery}`);
  }

  async function download(format: "csv" | "xlsx") {
    setExportError(null);
    try {
      await downloadFile(`/api/reports/${params.code}/export?format=${format}&${query}`, `${params.code}.${format}`);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "دریافت خروجی انجام نشد.");
    }
  }

  return (
    <>
      <Link href="/reports" className="report-back no-print"><Icon name="arrow" /> بازگشت به داشبورد گزارش‌ها</Link>
      <div className="page-head report-head">
        <div>
          <p className="report-code-pill" dir="ltr">{params.code}</p>
          <h2>{report.data?.title || "گزارش"}</h2>
          {report.data && <p>{toFaDigits(report.data.summary.count)} ردیف در گزارش · سال {toFaDigits(search.get("year") || currentJalaliYear())}</p>}
        </div>
        <div className="row-actions no-print">
          <button className="btn small secondary" onClick={() => download("csv")}>CSV</button>
          <button className="btn small secondary" onClick={() => download("xlsx")}>Excel</button>
          <button className="btn small" onClick={() => window.print()}>چاپ / PDF</button>
        </div>
      </div>
      <form className="card report-filter-card no-print" onSubmit={(event) => { event.preventDefault(); apply(); }}>
        <label>سال شمسی<input inputMode="numeric" value={toFaDigits(year)} onChange={(e) => setYear(e.target.value)} /></label>
        <label>وضعیت
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          {INQUIRY_STATUSES.map((item) => <option key={item} value={item}>{STATUS_META[item].label}</option>)}
        </select></label>
        <label>استان
        <select value={province} onChange={(e) => setProvince(e.target.value)}>
          <option value="">همه استان‌ها</option>
          {PROVINCES.map((name) => <option key={name}>{name}</option>)}
        </select></label>
        <label>دسته‌بندی
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">همه دسته‌ها</option>
          {Object.entries(CATEGORY_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select></label>
        <label>کد رهگیری<input placeholder="INQ-1405-000101" dir="ltr" value={tracking} onChange={(e) => setTracking(e.target.value)} /></label>
        <button className="btn small" type="submit"><Icon name="search" /> اعمال فیلتر</button>
      </form>
      {exportError ? <ErrorBox message={exportError} /> : null}
      {report.loading ? <Loading /> : null}
      {report.error ? <ErrorBox message={report.error} onRetry={report.reload} /> : null}
      {report.data ? (
        <div className="grid report-content">
          {report.data.chart && (
            <section className="card report-chart">
              <h3>{report.data.chart.type === "pie" ? "سهم هر وضعیت" : "نمای نموداری"}</h3>
              <ChartView key={query} chart={report.data.chart} />
            </section>
          )}
          {Boolean(report.data.charts?.length) && (
            <div className="grid report-charts">
              {report.data.charts?.map((item) => (
                <section key={item.title} className="card report-chart">
                  <h3>{item.title}</h3>
                  <ChartView chart={item.chart} />
                </section>
              ))}
            </div>
          )}
          <section className="card report-results">
            <h3>جدول گزارش</h3>
            {report.data.rows.length === 0 ? (
              <Empty title="ردیفی پیدا نشد" text="فیلترهای گزارش را تغییر دهید." />
            ) : (
              <div className="table-wrap">
                <table className="responsive">
                  <thead><tr>{report.data.columns.map((col) => <th key={col.key}>{col.label}</th>)}</tr></thead>
                  <tbody>
                    {report.data.rows.map((row, index) => (
                      <tr key={index} className={index < (page - 1) * pageSize || index >= page * pageSize ? "report-off-page" : undefined}>
                        {report.data!.columns.map((col) => <td key={col.key} data-label={col.label}>{typeof row[col.key] === "number" ? toFaDigits(row[col.key] as number) : row[col.key] ?? "—"}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="no-print">
              <Pagination page={page} pageSize={pageSize} total={report.data.rows.length} onPage={setPage} />
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

export default function ReportPage() {
  return <Suspense fallback={<Loading />}><ReportBody /></Suspense>;
}
