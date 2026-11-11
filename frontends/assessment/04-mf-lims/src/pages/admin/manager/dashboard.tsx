import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Activity,
  BarChart3,
  Gauge,
  Percent,
  Timer,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  CHART,
  STATUS_CHART_COLORS,
  chartAxisProps,
  chartGridProps,
} from "@/components/charts/chart-theme";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { StatusBadge } from "@/components/primitives";
import { DraggableWidgetGrid } from "@/components/ui/draggable-widget-grid";
import { MetricCard } from "@/components/ui/metric-card";
import {
  chartMotion,
  chartTransition,
  enterFadeUpVariants,
  MOTION_MS,
  staggerContainer,
} from "@/components/ui/motion-presets";
import { PageHeader } from "@/components/ui/page-header";
import {
  computeExecutiveKpis,
  criticalSlaRows,
  expertWorkload,
  statusDistribution,
} from "@/lib/analytics";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

export default function ManagerDashboardPage() {
  const inquiries = useLimsStore((s) => s.inquiries);
  /** Chart draw animates once on page mount; later widget remounts stay static */
  const [chartAnimActive, setChartAnimActive] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setChartAnimActive(false), MOTION_MS.chart + 80);
    return () => window.clearTimeout(id);
  }, []);

  const kpis = useMemo(() => computeExecutiveKpis(inquiries), [inquiries]);
  const distribution = useMemo(() => statusDistribution(inquiries), [inquiries]);
  const workload = useMemo(() => expertWorkload(inquiries), [inquiries]);
  const critical = useMemo(() => criticalSlaRows(inquiries), [inquiries]);

  const donutData = useMemo(
    () => distribution.filter((d) => d.value > 0),
    [distribution],
  );

  const widgets = useMemo(
    () => [
      {
        id: "kpis",
        title: "شاخص‌های کلیدی اجرایی",
        span: "full" as const,
        content: (
          <motion.div
            className="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-3"
            variants={staggerContainer}
            initial="hidden"
            animate="show"
          >
            <motion.div variants={enterFadeUpVariants} className="h-full">
              <MetricCard
                className="h-full transition-[box-shadow,border-color] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]"
                icon={Activity}
                label="استعلامات فعال"
                value={toPersianDigits(kpis.activeCount)}
                tone="info"
              />
            </motion.div>
            <motion.div variants={enterFadeUpVariants} className="h-full">
              <MetricCard
                className="h-full transition-[box-shadow,border-color] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]"
                icon={Percent}
                label="نرخ انتشار"
                value={`${toPersianDigits(kpis.publicationRate)}٪`}
                tone="ok"
              />
            </motion.div>
            <motion.div variants={enterFadeUpVariants} className="h-full">
              <MetricCard
                className="h-full transition-[box-shadow,border-color] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]"
                icon={Percent}
                label="نرخ رد"
                value={`${toPersianDigits(kpis.rejectionRate)}٪`}
                tone="danger"
              />
            </motion.div>
            <motion.div variants={enterFadeUpVariants} className="h-full">
              <MetricCard
                className="h-full transition-[box-shadow,border-color] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]"
                icon={Percent}
                label="نرخ انقضا"
                value={`${toPersianDigits(kpis.expirationRate)}٪`}
                tone="warn"
              />
            </motion.div>
            <motion.div variants={enterFadeUpVariants} className="h-full">
              <MetricCard
                className="h-full transition-[box-shadow,border-color] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]"
                icon={Timer}
                label="میانگین زمان پاسخ"
                value={`${toPersianDigits(kpis.avgResolutionDays)} روز`}
              />
            </motion.div>
            <motion.div variants={enterFadeUpVariants} className="h-full">
              <MetricCard
                className="h-full transition-[box-shadow,border-color] duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]"
                icon={Gauge}
                label="پایبندی به SLA"
                value={`${toPersianDigits(kpis.slaCompliance)}٪`}
                tone="ok"
              />
            </motion.div>
          </motion.div>
        ),
      },
      {
        id: "status-pie",
        title: "توزیع وضعیت پرونده‌ها (S1–S8)",
        content: (
          <motion.div
            className="h-72"
            initial={chartMotion.initial}
            animate={chartMotion.animate}
            transition={chartTransition}
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={3}
                  stroke={CHART.track}
                  strokeWidth={2}
                  isAnimationActive={chartAnimActive}
                  animationDuration={MOTION_MS.chart}
                  animationBegin={0}
                >
                  {donutData.map((entry, index) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_CHART_COLORS[index % STATUS_CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend
                  wrapperStyle={{
                    fontSize: 12,
                    color: "var(--color-muted)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </motion.div>
        ),
      },
      {
        id: "workload",
        title: "توزیع بار کاری کارشناسان",
        content: (
          <motion.div
            className="h-72"
            initial={chartMotion.initial}
            animate={chartMotion.animate}
            transition={{ ...chartTransition, delay: 0.06 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workload} layout="vertical" margin={{ right: 16, left: 8 }}>
                <CartesianGrid {...chartGridProps} horizontal={false} vertical />
                <XAxis type="number" tickFormatter={(v) => toPersianDigits(v)} {...chartAxisProps} />
                <YAxis type="category" dataKey="name" width={108} {...chartAxisProps} />
                <Tooltip
                  content={<ChartTooltip />}
                  cursor={{ fill: "rgba(59,130,246,0.12)" }}
                />
                <Bar
                  dataKey="value"
                  name="پرونده فعال"
                  fill={CHART.brand}
                  radius={[0, 10, 10, 0]}
                  barSize={16}
                  isAnimationActive={chartAnimActive}
                  animationDuration={MOTION_MS.chart}
                />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        ),
      },
      {
        id: "sla-critical",
        title: "هشدار پرونده‌های نزدیک به مهلت ۳۰ روزه",
        span: "full" as const,
        content:
          critical.length === 0 ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-8 text-center text-sm text-[color:var(--color-muted)]">
              مورد بحرانی فعالی وجود ندارد.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]/40">
              <table className="min-w-full text-[13px] text-[color:var(--color-foreground)]">
                <thead className="bg-[color:var(--color-surface-2)] text-[11px] text-[color:var(--color-muted)]">
                  <tr>
                    <th className="px-2.5 py-2 text-right font-medium">کد</th>
                    <th className="px-2.5 py-2 text-right font-medium">عنوان</th>
                    <th className="px-2.5 py-2 text-right font-medium">وضعیت</th>
                    <th className="px-2.5 py-2 text-right font-medium">روز سپری‌شده</th>
                    <th className="px-2.5 py-2 text-right font-medium">باقی‌مانده</th>
                    <th className="px-2.5 py-2 text-right font-medium">سطح هشدار</th>
                  </tr>
                </thead>
                <tbody>
                  {critical.map((row) => (
                    <tr
                      key={row.id}
                      className="border-t border-[color:var(--color-border)] transition-colors duration-[var(--motion-hover)] hover:bg-[color:var(--color-brand-soft)]"
                    >
                      <td className="px-2.5 py-2 font-medium tabular-nums text-[color:var(--color-action)]">
                        <Link
                          to={`/admin/manager/inquiry/${row.id}`}
                          className="hover:underline"
                        >
                          {toPersianDigits(row.tracking_code)}
                        </Link>
                      </td>
                      <td className="max-w-[16rem] truncate px-2.5 py-2 text-[color:var(--color-foreground)]">
                        {row.title}
                      </td>
                      <td className="px-2.5 py-2">
                        <StatusBadge status={row.status} showCode={false} />
                      </td>
                      <td className="px-2.5 py-2 tabular-nums">
                        {toPersianDigits(row.total_days_elapsed)}
                      </td>
                      <td className="px-2.5 py-2 tabular-nums">
                        {toPersianDigits(row.remainingDays)} روز
                      </td>
                      <td className="px-2.5 py-2">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                            row.alertLevel === "danger"
                              ? "bg-[color:var(--color-danger-bg)] text-[color:var(--color-danger-fg)]"
                              : "bg-[color:var(--color-warn-bg)] text-[color:var(--color-warn-fg)]",
                          )}
                        >
                          {row.alertLevel === "danger" ? "قرمز (<۵ روز)" : "زرد (۵–۱۰ روز)"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
      },
    ],
    [kpis, donutData, workload, critical, chartAnimActive],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="داشبورد اجرایی مدیرکل حقوقی"
        description="ویجت‌ها قابل جابجایی‌اند — ترتیب چیدمان در همین مرورگر ذخیره می‌شود"
        actions={
          <Link
            to="/admin/manager/reports"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[color:var(--color-brand)] px-4 text-sm font-medium text-white transition-colors duration-[var(--motion-hover)] hover:bg-[color:var(--color-brand-hover)]"
          >
            <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
            مرکز گزارش‌های ۱۲گانه
          </Link>
        }
      />

      <DraggableWidgetGrid
        widgets={widgets}
        storageKey="lims-manager-dashboard-widgets-v1"
      />
    </div>
  );
}
