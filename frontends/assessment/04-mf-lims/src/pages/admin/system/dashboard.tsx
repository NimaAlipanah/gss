import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BellRing,
  ClipboardList,
  Database,
  Gauge,
  Link2,
  MessageCircle,
  Radio,
  ScrollText,
  ServerCog,
  Settings,
  Shield,
  Timer,
  UserCog,
  Users,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { ChartFrame } from "@/components/charts/ChartFrame";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { SlaGauge } from "@/components/charts/SlaGauge";
import { SectionCard, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import {
  TAP_SCALE,
  chartMotion,
  enterFadeUpVariants,
  enterTransition,
  hoverLift,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { computeExecutiveKpis, criticalSlaRows, statusDistribution } from "@/lib/analytics";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { ROLE_LABELS, type SystemRole } from "@/types";

const ROLE_COLORS: Record<SystemRole, string> = {
  ROLE_ADMIN: CHART.brand,
  ROLE_MANAGER: CHART.teal,
  ROLE_EXPERT: CHART.sky,
  ROLE_USER: CHART.slate,
  GUEST_INACTIVE: CHART.amber,
};

export default function SystemAdminDashboardPage() {
  const reduceMotion = useReducedMotion();
  const inquiries = useLimsStore((s) => s.inquiries);
  const staffDirectory = useLimsStore((s) => s.staffDirectory);
  const auditLogs = useLimsStore((s) => s.auditLogs);
  const peykarLogs = useLimsStore((s) => s.peykarLogs);
  const comments = useLimsStore((s) => s.comments);
  const settings = useLimsStore((s) => s.systemSettings);
  const categories = useLimsStore((s) => s.categories);

  const kpis = useMemo(() => computeExecutiveKpis(inquiries), [inquiries]);
  const distribution = useMemo(() => statusDistribution(inquiries), [inquiries]);
  const critical = useMemo(() => criticalSlaRows(inquiries).slice(0, 6), [inquiries]);
  const donutData = useMemo(() => distribution.filter((d) => d.value > 0), [distribution]);

  const roleBreakdown = useMemo(() => {
    const roles: SystemRole[] = ["ROLE_ADMIN", "ROLE_MANAGER", "ROLE_EXPERT", "ROLE_USER", "GUEST_INACTIVE"];
    return roles.map((role) => ({
      role,
      label: ROLE_LABELS[role],
      value: staffDirectory.filter((s) => s.role === role).length,
    }));
  }, [staffDirectory]);

  const guestInactive = staffDirectory.filter((s) => s.role === "GUEST_INACTIVE").length;
  const peykarFailed = peykarLogs.filter(
    (p) => (p.status === "FAILED" || p.status === "INCOMPLETE_INPUT") && !p.manually_handled,
  ).length;
  const pendingComments = comments.filter(
    (c) => c.status === "PENDING_EXPERT" || c.status === "PENDING_MANAGER",
  ).length;
  const recentAudit = auditLogs.slice(0, 8);

  /** Chart draw animation only on first mount — subsequent store updates skip re-draw. */
  const chartsMountedRef = useRef(false);
  const [animateCharts, setAnimateCharts] = useState(true);
  useEffect(() => {
    if (chartsMountedRef.current) {
      setAnimateCharts(false);
      return;
    }
    chartsMountedRef.current = true;
    if (reduceMotion) {
      setAnimateCharts(false);
      return;
    }
    const id = window.setTimeout(() => setAnimateCharts(false), 450);
    return () => window.clearTimeout(id);
  }, [reduceMotion]);

  const healthItems = [
    {
      label: "پیام‌رسان شاد",
      ok: settings.shad_enabled && Boolean(settings.shad_webhook),
      detail: settings.shad_enabled ? "فعال" : "غیرفعال",
      icon: MessageCircle,
      href: "/admin/system/messengers",
    },
    {
      label: "پیام‌رسان بله",
      ok: settings.bale_enabled && Boolean(settings.bale_webhook),
      detail: settings.bale_enabled ? "فعال" : "غیرفعال",
      icon: Radio,
      href: "/admin/system/messengers",
    },
    {
      label: "تشدید خودکار SLA",
      ok: settings.auto_escalation_enabled,
      detail: settings.auto_escalation_enabled ? "روشن" : "خاموش",
      icon: BellRing,
      href: "/admin/system/settings",
    },
    {
      label: "همگام‌سازی پرگار",
      ok: peykarFailed === 0,
      detail: peykarFailed === 0 ? "بدون خطا" : `${toPersianDigits(peykarFailed)} خطا`,
      icon: Link2,
      href: "/admin/expert/peykar-errors",
    },
  ];

  const quickLinks = [
    {
      href: "/admin/system/settings",
      title: "تنظیمات SLA",
      desc: "مهلت‌های ۴۸ساعته / ۳۰روزه و نشست",
      icon: Timer,
    },
    {
      href: "/admin/system/messengers",
      title: "پیام‌رسان‌ها",
      desc: "وب‌هوک شاد و بله",
      icon: MessageCircle,
    },
    {
      href: "/admin/system/audit",
      title: "ممیزی سامانه",
      desc: "لاگ تغییر وضعیت و اقدامات",
      icon: ScrollText,
    },
    {
      href: "/admin/system/roles",
      title: "مدیریت نقش‌ها",
      desc: "تخصیص نقش کارکنان SSO",
      icon: UserCog,
    },
    {
      href: "/admin/manager/reports",
      title: "گزارش‌های ۱۲گانه",
      desc: "تحلیل عملکرد و روندها",
      icon: ClipboardList,
    },
    {
      href: "/admin/expert/categories",
      title: "دسته‌بندی حقوقی",
      desc: `${toPersianDigits(categories.length)} دسته فعال`,
      icon: Database,
    },
  ];

  const kpiItems = [
    {
      key: "active",
      icon: Activity,
      label: "استعلامات فعال",
      value: toPersianDigits(kpis.activeCount),
      tone: "brand" as const,
    },
    {
      key: "staff",
      icon: Users,
      label: "کارکنان ثبت‌شده",
      value: toPersianDigits(staffDirectory.length),
      tone: "brand" as const,
    },
    {
      key: "guest",
      icon: UserCog,
      label: "فاقد نقش (Guest)",
      value: toPersianDigits(guestInactive),
      tone: (guestInactive > 0 ? "warning" : "safe") as "warning" | "safe",
    },
    {
      key: "audit",
      icon: ScrollText,
      label: "رویداد ممیزی",
      value: toPersianDigits(auditLogs.length),
      tone: "brand" as const,
    },
    {
      key: "peykar",
      icon: Link2,
      label: "خطای پرگار",
      value: toPersianDigits(peykarFailed),
      tone: (peykarFailed > 0 ? "danger" : "safe") as "danger" | "safe",
    },
    {
      key: "sla",
      icon: Gauge,
      label: "پایبندی SLA",
      value: `${toPersianDigits(kpis.slaCompliance)}٪`,
      tone: "brand" as const,
    },
  ];

  return (
    <div className="space-y-5">
      <motion.div
        className="flex flex-wrap items-end justify-between gap-3"
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">داشبورد مدیر سیستم</h1>
          <p className="mt-1 text-sm text-muted">
            پایش سلامت زیرساخت، نقش‌ها، SLA و رخدادهای عملیاتی سامانه استعلامات حقوقی
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/system/settings"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-border bg-surface px-4 text-sm font-medium shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/30 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]"
          >
            <Settings className="h-4 w-4" />
            پیکربندی
          </Link>
          <Link
            to="/admin/system/roles"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 text-sm font-medium text-white transition-colors duration-[var(--motion-hover)] hover:bg-brand-hover"
          >
            <Shield className="h-4 w-4" />
            تخصیص نقش
          </Link>
        </div>
      </motion.div>

      {/* KPI strip */}
      <motion.div
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        {kpiItems.map((item) => (
          <Metric
            key={item.key}
            icon={item.icon}
            label={item.label}
            value={item.value}
            tone={item.tone}
            reduceMotion={!!reduceMotion}
          />
        ))}
      </motion.div>

      {/* Health rails + SLA snapshot */}
      <motion.div
        className="grid gap-4 xl:grid-cols-3"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <motion.div className="xl:col-span-2" variants={enterFadeUpVariants}>
          <SectionCard
            title="سلامت سرویس‌ها و یکپارچگی"
            description="وضعیت کانال‌ها، تشدید خودکار و همگام‌سازی"
            icon={ServerCog}
          >
            <div className="space-y-2.5">
              {healthItems.map((item) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.label}
                    {...(reduceMotion ? {} : hoverLift)}
                    whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                    transition={tapTransition}
                  >
                    <Link
                      to={item.href}
                      className={cn(
                        "group flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface-2/50 px-3 py-2.5",
                        "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color,background-color] duration-[var(--motion-hover)]",
                        "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/30 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)]",
                          item.ok
                            ? "bg-status-safe-bg text-status-safe-fg"
                            : "bg-status-danger-bg text-status-danger-fg",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{item.label}</span>
                          <Badge tone={item.ok ? "safe" : "danger"}>
                            {item.ok ? "سالم" : "نیازمند رسیدگی"}
                          </Badge>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">{item.detail}</span>
                        <span
                          className="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-2"
                          aria-hidden
                        >
                          <span
                            className={cn(
                              "block h-full rounded-full transition-[width] duration-[var(--motion-enter)]",
                              item.ok ? "w-full bg-[var(--color-ok)]" : "w-1/3 bg-[var(--color-danger)]",
                            )}
                          />
                        </span>
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </SectionCard>
        </motion.div>

        <motion.div variants={enterFadeUpVariants}>
          <SectionCard title="نمای لحظه‌ای SLA" icon={Timer} description="پایبندی و پیکربندی فعال">
            <div className="mb-4">
              <SlaGauge
                label="پایبندی چرخه ۳۰روزه"
                value={kpis.slaCompliance}
                hint={
                  critical.length > 0
                    ? `${toPersianDigits(critical.length)} پرونده در محدوده هشدار`
                    : "بدون پرونده بحرانی فعال"
                }
              />
            </div>
            <ul className="space-y-3 text-sm">
              <ConfigRow label="مهلت کارشناس" value={`${toPersianDigits(settings.expert_sla_hours)} ساعت`} />
              <ConfigRow label="مهلت مدیرکل" value={`${toPersianDigits(settings.manager_sla_hours)} ساعت`} />
              <ConfigRow label="چرخه کل" value={`${toPersianDigits(settings.total_cycle_days)} روز`} />
              <ConfigRow
                label="انقضای نشست"
                value={`${toPersianDigits(settings.session_timeout_minutes)} دقیقه`}
              />
              <ConfigRow
                label="تقویم کاری"
                value={settings.calendar_mode === "business" ? "روزهای کاری" : "پیوسته ۲۴×۷"}
              />
              <ConfigRow
                label="تشدید خودکار"
                value={settings.auto_escalation_enabled ? "فعال" : "غیرفعال"}
              />
            </ul>
            <Link
              to="/admin/system/settings"
              className="mt-4 inline-flex text-sm font-medium text-brand transition-opacity duration-[var(--motion-hover)] hover:opacity-80"
            >
              ویرایش تنظیمات ←
            </Link>
          </SectionCard>
        </motion.div>
      </motion.div>

      {/* Quick links */}
      <motion.div
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.href}
              variants={enterFadeUpVariants}
              {...(reduceMotion ? {} : hoverLift)}
              whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
              transition={hoverTransition}
            >
              <Link
                to={item.href}
                className={cn(
                  "group block rounded-[var(--radius-card)] border border-border bg-surface p-4",
                  "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                  "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/40 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                )}
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] bg-brand/10 text-brand transition-colors duration-[var(--motion-hover)] group-hover:bg-brand group-hover:text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{item.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted">{item.desc}</span>
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Donut + bar — mount animation once */}
      <motion.div
        className="grid gap-4 xl:grid-cols-2"
        {...(reduceMotion ? {} : chartMotion)}
        initial={reduceMotion ? false : chartMotion.initial}
      >
        <ChartFrame title="توزیع نقش کارکنان ستادی" icon={Users} description="ترکیب نقش‌های فعال در SSO">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={roleBreakdown} margin={{ right: 8, left: 8 }}>
              <CartesianGrid {...chartGridProps} />
              <XAxis
                dataKey="label"
                {...chartAxisProps}
                interval={0}
                angle={-12}
                textAnchor="end"
                height={56}
              />
              <YAxis
                allowDecimals={false}
                tickFormatter={(v) => toPersianDigits(v)}
                {...chartAxisProps}
                width={32}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(148,163,184,0.12)" }} />
              <Bar
                dataKey="value"
                name="تعداد"
                radius={[10, 10, 4, 4]}
                barSize={36}
                isAnimationActive={animateCharts}
                animationDuration={400}
              >
                {roleBreakdown.map((entry) => (
                  <Cell key={entry.role} fill={ROLE_COLORS[entry.role]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="توزیع وضعیت استعلامات (S1–S8)" icon={Activity}>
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
                isAnimationActive={animateCharts}
                animationDuration={400}
              >
                {donutData.map((entry, index) => (
                  <Cell
                    key={entry.status}
                    fill={STATUS_CHART_COLORS[index % STATUS_CHART_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartFrame>
      </motion.div>

      {/* Alerts | Events */}
      <motion.div
        className="grid gap-4 xl:grid-cols-2"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <motion.div variants={enterFadeUpVariants}>
          <SectionCard
            title="آخرین رویدادهای ممیزی"
            description="جدول tbl_audit_log — رخدادهای اخیر عملیاتی"
            icon={ScrollText}
            actions={
              <Link
                to="/admin/system/audit"
                className="text-xs font-medium text-brand transition-opacity duration-[var(--motion-hover)] hover:opacity-80"
              >
                مشاهده کامل
              </Link>
            }
          >
            <div className="space-y-2">
              {recentAudit.map((log) => (
                <motion.div
                  key={log.id}
                  className={cn(
                    "rounded-[var(--radius-card)] border border-border bg-surface-2/50 px-3 py-2.5",
                    "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                    "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/20 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                  )}
                  {...(reduceMotion ? {} : hoverLift)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{log.action}</p>
                    <span className="text-[11px] text-muted">{toPersianDigits(log.created_at_jalali)}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">{log.details}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {log.actor_name} ·{" "}
                    {log.actor_role === "SYSTEM" ? "سیستم" : ROLE_LABELS[log.actor_role]}
                  </p>
                </motion.div>
              ))}
            </div>
          </SectionCard>
        </motion.div>

        <motion.div variants={enterFadeUpVariants}>
          <SectionCard
            title="هشدارهای عملیاتی"
            description="موارد نیازمند اقدام مدیر سیستم"
            icon={AlertTriangle}
          >
            <div className="space-y-3">
              <AlertRow
                tone={guestInactive > 0 ? "warning" : "safe"}
                title="کاربران فاقد نقش"
                detail={
                  guestInactive > 0
                    ? `${toPersianDigits(guestInactive)} نفر در انتظار تخصیص نقش SSO`
                    : "همه کارکنان نقش فعال دارند"
                }
                href="/admin/system/roles"
                reduceMotion={!!reduceMotion}
              />
              <AlertRow
                tone={peykarFailed > 0 ? "danger" : "safe"}
                title="خطاهای همگام‌سازی پرگار"
                detail={
                  peykarFailed > 0
                    ? `${toPersianDigits(peykarFailed)} مورد نیازمند بررسی`
                    : "صف خطا خالی است"
                }
                href="/admin/expert/peykar-errors"
                reduceMotion={!!reduceMotion}
              />
              <AlertRow
                tone={pendingComments > 0 ? "warning" : "safe"}
                title="نظرات در انتظار رسیدگی"
                detail={`${toPersianDigits(pendingComments)} نظر باز`}
                href="/admin/comments"
                reduceMotion={!!reduceMotion}
              />
              <AlertRow
                tone={critical.length > 0 ? "danger" : "safe"}
                title="پرونده نزدیک به انقضای ۳۰روزه"
                detail={
                  critical.length > 0
                    ? `${toPersianDigits(critical.length)} پرونده در محدوده خطر`
                    : "مورد بحرانی فعالی نیست"
                }
                href="/admin/manager/dashboard"
                reduceMotion={!!reduceMotion}
              />
            </div>

            {critical.length > 0 ? (
              <div className="mt-4 overflow-x-auto rounded-[var(--radius-card)] border border-border">
                <table className="min-w-full text-sm">
                  <thead className="bg-surface-2 text-xs text-muted">
                    <tr>
                      <th className="px-3 py-2 text-right">کد پیگیری</th>
                      <th className="px-3 py-2 text-right">وضعیت</th>
                      <th className="px-3 py-2 text-right">باقی‌مانده</th>
                    </tr>
                  </thead>
                  <tbody>
                    {critical.map((row) => (
                      <tr key={row.id} className="border-t border-border">
                        <td className="px-3 py-2 font-medium text-brand">
                          {toPersianDigits(row.tracking_code)}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge status={row.status} showCode={false} />
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={
                              row.alertLevel === "danger"
                                ? "text-status-danger-fg"
                                : "text-status-warning-fg"
                            }
                          >
                            {toPersianDigits(row.remainingDays)} روز
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </SectionCard>
        </motion.div>
      </motion.div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  tone = "brand",
  reduceMotion,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  tone?: "brand" | "safe" | "warning" | "danger";
  reduceMotion: boolean;
}) {
  const toneClass = {
    brand: "bg-brand/10 text-brand",
    safe: "bg-status-safe-bg text-status-safe-fg",
    warning: "bg-status-warning-bg text-status-warning-fg",
    danger: "bg-status-danger-bg text-status-danger-fg",
  }[tone];

  return (
    <motion.div
      variants={enterFadeUpVariants}
      {...(reduceMotion ? {} : hoverLift)}
      whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
      transition={hoverTransition}
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-surface p-4",
        "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
      )}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">{label}</p>
        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-foreground">{value}</p>
    </motion.div>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-border/70 pb-2 last:border-0 last:pb-0">
      <span className="text-muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </li>
  );
}

function AlertRow({
  tone,
  title,
  detail,
  href,
  reduceMotion,
}: {
  tone: "safe" | "warning" | "danger";
  title: string;
  detail: string;
  href: string;
  reduceMotion: boolean;
}) {
  const toneClass = {
    safe: "border-[color:var(--color-ok)]/30 bg-[color:var(--color-ok-bg)]",
    warning: "border-[color:var(--color-warn)]/30 bg-[color:var(--color-warn-bg)]",
    danger: "border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger-bg)]",
  }[tone];

  return (
    <motion.div
      {...(reduceMotion ? {} : hoverLift)}
      whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
      transition={tapTransition}
    >
      <Link
        to={href}
        className={cn(
          "block rounded-[var(--radius-card)] border px-3 py-2.5",
          "shadow-[var(--elevation-card-shadow)] transition-[box-shadow] duration-[var(--motion-hover)]",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
          toneClass,
        )}
      >
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted">{detail}</p>
      </Link>
    </motion.div>
  );
}
