import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Filter, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import {
  CHART,
  STATUS_CHART_COLORS,
  chartAxisProps,
  chartGridProps,
} from "@/components/charts/chart-theme";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { ReportChartShell } from "@/components/charts/ReportChartShell";
import { SlaGauge } from "@/components/charts/SlaGauge";
import { DrillTable } from "@/components/reports/DrillTable";
import { ExportToolbar } from "@/components/reports/ExportToolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import {
  applyReportFilters,
  criticalSlaRows,
  EMPTY_REPORT_FILTERS,
  expertWorkload,
  faqUsage,
  monthlyTrend,
  provinceRadar,
  rejectionBreakdown,
  statusDistribution,
  type ReportFilters,
} from "@/lib/analytics";
import { displayInquiryTitle, isSystemAdminRole } from "@/lib/admin-privacy";
import { toPersianDigits } from "@/lib/persian";
import { REPORTS_CATALOG, type ReportCode } from "@/lib/reports-catalog";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { STATUS_META, type InquiryStatus } from "@/types";

const filterControlClass =
  "h-9 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-2.5 text-sm text-[color:var(--color-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30";

const legendStyle = { fontSize: 12, color: "var(--color-muted)" } as const;

export default function ManagerReportsPage() {
  const inquiries = useLimsStore((s) => s.inquiries);
  const categories = useLimsStore((s) => s.categories);
  const systemSettings = useLimsStore((s) => s.systemSettings);
  const currentRole = useLimsStore((s) => s.currentUser.role);
  const maskBody = isSystemAdminRole(currentRole);
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_REPORT_FILTERS);
  const [active, setActive] = useState<ReportCode>("RPT-01");

  const filtered = useMemo(() => applyReportFilters(inquiries, filters), [inquiries, filters]);
  const provinces = useMemo(
    () => Array.from(new Set(inquiries.map((i) => i.province))),
    [inquiries],
  );

  const distribution = useMemo(() => statusDistribution(filtered), [filtered]);
  const rejectedRows = useMemo(
    () => filtered.filter((i) => i.status === "REJECTED"),
    [filtered],
  );
  const expiredRows = useMemo(
    () => filtered.filter((i) => i.status === "EXPIRED" || i.is_archived),
    [filtered],
  );
  const returnedRows = useMemo(
    () => filtered.filter((i) => i.status === "RETURNED" || i.revision_count > 0),
    [filtered],
  );
  const workload = useMemo(() => expertWorkload(filtered), [filtered]);
  const pareto = useMemo(() => rejectionBreakdown(filtered), [filtered]);
  const trend = useMemo(() => monthlyTrend(filtered), [filtered]);
  const faqRaw = useMemo(() => faqUsage(filtered), [filtered]);
  const faq = useMemo(
    () =>
      faqRaw.map((f) => ({
        ...f,
        title: displayInquiryTitle(currentRole, f.title),
      })),
    [faqRaw, currentRole],
  );
  const radar = useMemo(() => provinceRadar(filtered), [filtered]);
  const atRisk = useMemo(() => criticalSlaRows(filtered), [filtered]);

  const activeMeta = REPORTS_CATALOG.find((r) => r.code === active);

  const expiredStageData = useMemo(
    () => [
      {
        stage: "کارشناس",
        value: expiredRows.filter((i) => !i.assigned_expert_id || i.status === "EXPIRED").length,
      },
      {
        stage: "مدیرکل",
        value: expiredRows.filter((i) => i.revision_count > 0).length,
      },
      {
        stage: "بایگانی",
        value: expiredRows.filter((i) => i.is_archived).length,
      },
    ],
    [expiredRows],
  );

  const returnTrend = useMemo(
    () =>
      returnedRows.map((i, idx) => ({
        index: toPersianDigits(idx + 1),
        revisions: i.revision_count,
      })),
    [returnedRows],
  );

  const resolutionSeries = useMemo(
    () =>
      filtered.slice(0, 12).map((i) => ({
        code: toPersianDigits(i.tracking_code.slice(-4)),
        expert: Math.min(72, i.sla_elapsed_hours || i.total_days_elapsed * 8),
        manager:
          i.status === "PENDING" || i.status === "PUBLISHED"
            ? Math.min(48, i.sla_elapsed_hours)
            : 12,
        totalDays: i.total_days_elapsed,
      })),
    [filtered],
  );

  const exportRows = useMemo(() => {
    switch (active) {
      case "RPT-01":
        return distribution.map((d) => ({ کد: d.code, وضعیت: d.label, تعداد: d.value }));
      case "RPT-02":
        return rejectedRows.map((i) => ({
          کد: i.tracking_code,
          علت: i.rejection_category ?? "",
          توضیح: i.rejection_reason ?? "",
          بازگشت: i.revision_count,
        }));
      case "RPT-05":
        return workload.map((w) => ({ کارشناس: w.name, فعال: w.value }));
      case "RPT-08":
        return atRisk.map((i) => ({
          کد: i.tracking_code,
          باقیمانده: i.remainingDays,
          سطح: i.alertLevel,
        }));
      case "RPT-09":
        return pareto.map((p) => ({
          علت: p.name,
          فراوانی: p.value,
          درصد: p.percent,
          تجمعی: p.cumulativePercent,
        }));
      case "RPT-11":
        return faq.map((f) => ({
          عنوان: displayInquiryTitle(currentRole, f.title),
          بازدید: f.views,
          مفید: f.useful,
        }));
      case "RPT-12":
        return radar.map((r) => ({
          استان: r.province,
          کل: r.total,
          انتشار: r.publicationRate,
          رد: r.rejectionRate,
          SLA: r.sla,
        }));
      default:
        return filtered.map((i) => ({
          کد: i.tracking_code,
          عنوان: displayInquiryTitle(currentRole, i.title),
          وضعیت: i.status,
          استان: i.province,
        }));
    }
  }, [active, distribution, rejectedRows, workload, atRisk, pareto, faq, radar, filtered, currentRole]);

  const closed = filtered.filter((i) => ["PUBLISHED", "REJECTED", "EXPIRED"].includes(i.status));
  const slaCompliance = Math.round(
    (closed.filter((i) => i.total_days_elapsed <= 30).length / Math.max(1, closed.length)) * 100,
  );
  const expertSla = Math.max(
    40,
    100 -
      Math.round(
        filtered.reduce((s, i) => s + i.sla_elapsed_hours, 0) / Math.max(1, filtered.length),
      ),
  );
  const managerSla = Math.max(
    35,
    100 -
      Math.round(
        filtered.filter((i) => i.status === "PENDING" && i.sla_elapsed_hours > 40).length * 12,
      ),
  );

  const summary = [
    { label: "نمونه فیلترشده", value: toPersianDigits(filtered.length) },
    { label: "رد شده", value: toPersianDigits(rejectedRows.length) },
    { label: "در خطر SLA", value: toPersianDigits(atRisk.length) },
    { label: "انطباق ۳۰روزه", value: `${toPersianDigits(slaCompliance)}٪` },
  ];

  return (
    <div className="space-y-3">
      <PageHeader
        className="mb-0"
        title="گزارش‌های تحلیلی ۱۲گانه"
        description="فیلتر مشترک، Drill-down و خروجی Excel / PDF / چاپ — RPT-01 تا RPT-12"
      />

      {maskBody ? (
        <div className="rounded-[var(--radius-control)] border border-[color:var(--color-warn)]/35 bg-[color:var(--color-warn-bg)] px-3 py-2 text-xs leading-6 text-status-warning-fg">
          {displayInquiryTitle(currentRole, "")}
        </div>
      ) : null}

      {/* KPI بالای فیلتر */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {summary.map((item) => (
          <div
            key={item.label}
            className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 shadow-[var(--elevation-card-shadow)]"
          >
            <p className="text-[10px] text-[color:var(--color-muted)]">{item.label}</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[color:var(--color-foreground)]">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* فیلتر پایه فشرده — ۲ ردیف در lg (۴×۲) */}
      <SurfaceCard padded={false}>
        <div className="flex items-center justify-between gap-2 border-b border-[color:var(--color-border)] px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <Filter className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[color:var(--color-foreground)]">فیلترهای پایه</p>
              <p className="text-[10px] text-[color:var(--color-muted)]">اعمال هم‌زمان روی همه RPTها</p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8"
            onClick={() => setFilters(EMPTY_REPORT_FILTERS)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازنشانی
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3 lg:grid-cols-4">
          <CompactField label="سال شمسی">
            <Input
              className={cn(filterControlClass, "shadow-none")}
              value={filters.year}
              onChange={(e) => setFilters({ ...filters, year: e.target.value })}
              placeholder="۱۴۰۴"
            />
          </CompactField>
          <CompactField label="استان">
            <select
              className={filterControlClass}
              value={filters.province}
              onChange={(e) => setFilters({ ...filters, province: e.target.value })}
            >
              <option value="all">همه استان‌ها</option>
              {provinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </CompactField>
          <CompactField label="دسته‌بندی">
            <select
              className={filterControlClass}
              value={filters.categoryId}
              onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
            >
              <option value="all">همه</option>
              {categories
                .filter((c) => !c.parent_id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
          </CompactField>
          <CompactField label="وضعیت">
            <select
              className={filterControlClass}
              value={filters.status}
              onChange={(e) =>
                setFilters({ ...filters, status: e.target.value as InquiryStatus | "all" })
              }
            >
              <option value="all">همه وضعیت‌ها</option>
              {(Object.keys(STATUS_META) as InquiryStatus[]).map((status) => (
                <option key={status} value={status}>
                  {STATUS_META[status].label} ({STATUS_META[status].code})
                </option>
              ))}
            </select>
          </CompactField>
          <CompactField label="از تاریخ">
            <Input
              className={cn(filterControlClass, "shadow-none")}
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              placeholder="۱۴۰۴/۰۱/۰۱"
            />
          </CompactField>
          <CompactField label="تا تاریخ">
            <Input
              className={cn(filterControlClass, "shadow-none")}
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              placeholder="۱۴۰۴/۱۲/۲۹"
            />
          </CompactField>
          <CompactField label="کد رهگیری">
            <Input
              className={cn(filterControlClass, "shadow-none")}
              value={filters.trackingCode}
              onChange={(e) => setFilters({ ...filters, trackingCode: e.target.value })}
              placeholder="جستجوی کد"
            />
          </CompactField>
          <CompactField label="بایگانی">
            <select
              className={filterControlClass}
              value={filters.archived}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  archived: e.target.value as ReportFilters["archived"],
                })
              }
            >
              <option value="all">همه</option>
              <option value="active">فعال / عملیاتی</option>
              <option value="archived">بایگانی‌شده</option>
            </select>
          </CompactField>
        </div>
      </SurfaceCard>

      <div className="grid gap-3 xl:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <SurfaceCard padded={false} className="overflow-hidden">
            <p className="border-b border-[color:var(--color-border)] px-2.5 py-1.5 text-[10px] font-medium text-[color:var(--color-muted)]">
              فهرست RPT
            </p>
            <div className="flex gap-1 overflow-x-auto p-1 xl:block xl:space-y-0.5 xl:overflow-visible">
              {REPORTS_CATALOG.map((report) => {
                const selected = active === report.code;
                return (
                  <button
                    key={report.code}
                    type="button"
                    onClick={() => setActive(report.code)}
                    className={cn(
                      "flex min-w-[9.5rem] items-center gap-1.5 rounded-[var(--radius-control)] px-2 py-1.5 text-right transition-colors duration-[var(--motion-hover)] xl:min-w-0 xl:w-full",
                      selected
                        ? "bg-[color:var(--color-action)] text-white shadow-[0_4px_12px_rgb(59_130_246_/_0.25)]"
                        : "text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]",
                    )}
                  >
                    <span
                      className={cn(
                        "shrink-0 rounded px-1 py-0.5 font-mono text-[9px] tabular-nums",
                        selected
                          ? "bg-white/15 text-white"
                          : "bg-[color:var(--color-background)] text-[color:var(--color-muted)]",
                      )}
                    >
                      {report.code}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold leading-4">
                      {report.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </SurfaceCard>
        </aside>

        <section className="space-y-3">
          <SurfaceCard
            padded={false}
            className="flex flex-wrap items-center justify-between gap-2 p-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[11px] tabular-nums text-[color:var(--color-brand)]">
                  {activeMeta?.code}
                </p>
                <h2 className="truncate text-sm font-bold text-[color:var(--color-foreground)] sm:text-base">
                  {activeMeta?.title}
                </h2>
              </div>
            </div>
            <ExportToolbar reportCode={active} rows={exportRows} />
          </SurfaceCard>

          {active === "RPT-01" ? (
            <div className="grid items-stretch gap-3 xl:grid-cols-2">
              <ReportChartShell
                title="توزیع وضعیت‌ها"
                subtitle="دونات S1 تا S8"
                height={300}
                footer={
                  <div className="flex flex-wrap gap-1.5">
                    {distribution.map((d, idx) => (
                      <span
                        key={d.status}
                        className="inline-flex items-center gap-1 rounded-full bg-[color:var(--color-background)] px-2 py-0.5 text-[10px]"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            background: STATUS_CHART_COLORS[idx % STATUS_CHART_COLORS.length],
                          }}
                        />
                        {d.code}: {toPersianDigits(d.value)}
                      </span>
                    ))}
                  </div>
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distribution.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius="58%"
                      outerRadius="82%"
                      paddingAngle={3}
                      stroke={CHART.track}
                      strokeWidth={2}
                    >
                      {distribution
                        .filter((d) => d.value > 0)
                        .map((entry, index) => (
                          <Cell
                            key={entry.status}
                            fill={STATUS_CHART_COLORS[index % STATUS_CHART_COLORS.length]}
                          />
                        ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </ReportChartShell>
              <DrillTable
                headers={["کد", "وضعیت", "تعداد"]}
                rows={distribution.map((d) => [d.code, d.label, toPersianDigits(d.value)])}
              />
            </div>
          ) : null}

          {active === "RPT-02" ? (
            <DrillTable
              headers={["کد رهگیری", "علت", "توضیح", "نقش", "بازگشت قبل از رد"]}
              rows={rejectedRows.map((i) => [
                toPersianDigits(i.tracking_code),
                i.rejection_category ?? "—",
                i.rejection_reason ?? "—",
                "مدیرکل/کارشناس",
                toPersianDigits(i.revision_count),
              ])}
            />
          ) : null}

          {active === "RPT-03" ? (
            <div className="grid items-stretch gap-4 xl:grid-cols-2">
              <ReportChartShell title="گلوگاه انقضا" subtitle="تفکیک مرحله انقضا / بایگانی" height={320}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={expiredStageData} barSize={42}>
                    <CartesianGrid {...chartGridProps} />
                    <XAxis dataKey="stage" {...chartAxisProps} />
                    <YAxis allowDecimals={false} tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(59,130,246,0.12)" }} />
                    <Bar dataKey="value" name="تعداد" radius={[10, 10, 4, 4]}>
                      {expiredStageData.map((entry) => (
                        <Cell
                          key={entry.stage}
                          fill={
                            entry.stage === "بایگانی"
                              ? CHART.slate
                              : entry.stage === "مدیرکل"
                                ? CHART.amber
                                : CHART.rose
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ReportChartShell>
              <DrillTable
                headers={["کد", "وضعیت", "بایگانی", "روز ماندگاری"]}
                rows={expiredRows.map((i) => [
                  toPersianDigits(i.tracking_code),
                  i.status,
                  i.is_archived ? "بله" : "خیر",
                  toPersianDigits(i.total_days_elapsed),
                ])}
              />
            </div>
          ) : null}

          {active === "RPT-04" ? (
            <div className="grid items-stretch gap-4 xl:grid-cols-2">
              <ReportChartShell title="روند بازگشت‌ها" subtitle="تعداد اصلاح به ازای هر پرونده" height={320}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={returnTrend}>
                    <defs>
                      <linearGradient id="returnFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={CHART.amber} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={CHART.amber} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...chartGridProps} />
                    <XAxis dataKey="index" {...chartAxisProps} />
                    <YAxis allowDecimals={false} tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} width={36} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="revisions"
                      name="تعداد بازگشت"
                      stroke={CHART.amber}
                      strokeWidth={2.5}
                      fill="url(#returnFill)"
                      dot={{ r: 3, fill: CHART.amber, strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ReportChartShell>
              <DrillTable
                headers={["کد", "تعداد بازگشت", "آخرین علت"]}
                rows={returnedRows.map((i) => [
                  toPersianDigits(i.tracking_code),
                  toPersianDigits(i.revision_count),
                  i.return_note ?? "—",
                ])}
              />
            </div>
          ) : null}

          {active === "RPT-05" ? (
            <ReportChartShell
              title="مقایسه کارشناسان"
              subtitle="حجم پرونده‌های فعال به تفکیک کارشناس"
              height={360}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workload} layout="vertical" margin={{ right: 16, left: 8 }}>
                  <CartesianGrid {...chartGridProps} horizontal={false} vertical />
                  <XAxis type="number" tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} />
                  <YAxis type="category" dataKey="name" width={108} {...chartAxisProps} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(59,130,246,0.12)" }} />
                  <Bar dataKey="value" name="پرونده فعال" radius={[0, 10, 10, 0]} barSize={18} fill={CHART.brand} />
                </BarChart>
              </ResponsiveContainer>
            </ReportChartShell>
          ) : null}

          {active === "RPT-06" ? (
            <ReportChartShell
              title="زمان پاسخ‌گویی"
              subtitle="ساعت کارشناس / مدیرکل و روز کل چرخه"
              height={360}
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={resolutionSeries}>
                  <defs>
                    <linearGradient id="expertFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.sky} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={CHART.sky} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="managerFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.teal} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={CHART.teal} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis dataKey="code" {...chartAxisProps} />
                  <YAxis tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} width={36} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={legendStyle} />
                  <Area
                    type="monotone"
                    dataKey="expert"
                    name="ساعت کارشناس"
                    stroke={CHART.sky}
                    fill="url(#expertFill)"
                    strokeWidth={2.25}
                  />
                  <Area
                    type="monotone"
                    dataKey="manager"
                    name="ساعت مدیرکل"
                    stroke={CHART.teal}
                    fill="url(#managerFill)"
                    strokeWidth={2.25}
                  />
                  <Line
                    type="monotone"
                    dataKey="totalDays"
                    name="روز کل"
                    stroke={CHART.brand}
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ReportChartShell>
          ) : null}

          {active === "RPT-07" ? (
            <div className="grid gap-4 md:grid-cols-3">
              <SlaGauge label="انطباق SLA کل (۳۰ روز)" value={slaCompliance} hint="هدف سازمانی: حداقل ۸۵٪" />
              <SlaGauge
                label={`انطباق کارشناس (${toPersianDigits(systemSettings.expert_sla_hours)}س)`}
                value={expertSla}
                hint={`میانگین فاصله از سقف ${toPersianDigits(systemSettings.expert_sla_hours)} ساعت`}
              />
              <SlaGauge
                label={`انطباق مدیرکل (${toPersianDigits(systemSettings.manager_sla_hours)}س)`}
                value={managerSla}
                hint={`پرونده‌های نزدیک به نقض ${toPersianDigits(systemSettings.manager_sla_hours)}س`}
              />
            </div>
          ) : null}

          {active === "RPT-08" ? (
            <DrillTable
              headers={["کد", "عنوان", "وضعیت", "روز گذشته", "باقی‌مانده", "هشدار"]}
              rows={atRisk.map((i) => [
                toPersianDigits(i.tracking_code),
                displayInquiryTitle(currentRole, i.title),
                i.status,
                toPersianDigits(i.total_days_elapsed),
                toPersianDigits(i.remainingDays),
                i.alertLevel === "danger" ? "قرمز" : "زرد",
              ])}
            />
          ) : null}

          {active === "RPT-09" ? (
            <ReportChartShell title="پارتو علل رد" subtitle="فراوانی + درصد تجمعی" height={360}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={pareto} margin={{ top: 8, right: 8 }}>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis dataKey="name" {...chartAxisProps} interval={0} angle={-12} textAnchor="end" height={56} />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={(v) => toPersianDigits(v)}
                    {...chartAxisProps}
                    width={36}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickFormatter={(v) => `${toPersianDigits(v)}٪`}
                    {...chartAxisProps}
                    width={42}
                  />
                  <Tooltip content={<ChartTooltip valueSuffix="" />} />
                  <Legend wrapperStyle={legendStyle} />
                  <Bar
                    yAxisId="left"
                    dataKey="value"
                    name="فراوانی"
                    fill={CHART.rose}
                    radius={[8, 8, 0, 0]}
                    barSize={36}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativePercent"
                    name="درصد تجمعی"
                    stroke={CHART.brand}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: CHART.brand, strokeWidth: 0 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ReportChartShell>
          ) : null}

          {active === "RPT-10" ? (
            <ReportChartShell title="روند ماهانه" subtitle="ثبت در برابر انتشار" height={360}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <defs>
                    <linearGradient id="regFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.brand} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={CHART.brand} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="pubFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.teal} stopOpacity={0.25} />
                      <stop offset="100%" stopColor={CHART.teal} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis dataKey="month" {...chartAxisProps} />
                  <YAxis tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} width={36} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={legendStyle} />
                  <Area
                    type="monotone"
                    dataKey="registered"
                    name="ثبت‌شده"
                    stroke={CHART.brand}
                    fill="url(#regFill)"
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="published"
                    name="منتشرشده"
                    stroke={CHART.teal}
                    fill="url(#pubFill)"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ReportChartShell>
          ) : null}

          {active === "RPT-11" ? (
            <div className="grid items-stretch gap-4 xl:grid-cols-2">
              <ReportChartShell title="پربازدیدترین پاسخ‌ها" subtitle="بانک دانش عمومی" height={340}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={faq.slice(0, 8)} layout="vertical" margin={{ right: 12, left: 4 }}>
                    <CartesianGrid {...chartGridProps} horizontal={false} vertical />
                    <XAxis type="number" tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} />
                    <YAxis
                      type="category"
                      dataKey="title"
                      width={120}
                      tick={{ fill: CHART.axis, fontSize: 10 }}
                      tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 16)}…` : v)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(59,130,246,0.12)" }} />
                    <Bar dataKey="views" name="بازدید" radius={[0, 10, 10, 0]} barSize={14} fill={CHART.sky} />
                  </BarChart>
                </ResponsiveContainer>
              </ReportChartShell>
              <DrillTable
                headers={["عنوان", "دسته‌بندی", "بازدید", "مفید"]}
                rows={faq.map((f) => [
                  f.title,
                  f.category,
                  toPersianDigits(f.views),
                  toPersianDigits(f.useful),
                ])}
              />
            </div>
          ) : null}

          {active === "RPT-12" ? (
            <div className="grid items-stretch gap-4 xl:grid-cols-2">
              <ReportChartShell title="رادار مقایسه‌ای استان‌ها" subtitle="انتشار در برابر SLA" height={380}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radar} cx="50%" cy="52%" outerRadius="72%">
                    <PolarGrid stroke={CHART.grid} />
                    <PolarAngleAxis dataKey="province" tick={{ fill: CHART.axis, fontSize: 11 }} />
                    <PolarRadiusAxis
                      angle={30}
                      tick={{ fill: CHART.axis, fontSize: 10 }}
                      tickFormatter={(v) => toPersianDigits(v)}
                      axisLine={false}
                    />
                    <Radar
                      name="نرخ انتشار"
                      dataKey="publicationRate"
                      stroke={CHART.teal}
                      fill={CHART.teal}
                      fillOpacity={0.22}
                      strokeWidth={2}
                    />
                    <Radar
                      name="SLA"
                      dataKey="sla"
                      stroke={CHART.brand}
                      fill={CHART.brand}
                      fillOpacity={0.16}
                      strokeWidth={2}
                    />
                    <Legend wrapperStyle={legendStyle} />
                    <Tooltip content={<ChartTooltip />} />
                  </RadarChart>
                </ResponsiveContainer>
              </ReportChartShell>
              <DrillTable
                headers={["استان", "کل", "انتشار٪", "رد٪", "SLA٪"]}
                rows={radar.map((r) => [
                  r.province,
                  toPersianDigits(r.total),
                  toPersianDigits(r.publicationRate),
                  toPersianDigits(r.rejectionRate),
                  toPersianDigits(r.sla),
                ])}
              />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function CompactField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-1 text-[11px]">
      <span className="text-[color:var(--color-muted)]">{label}</span>
      {children}
    </label>
  );
}
