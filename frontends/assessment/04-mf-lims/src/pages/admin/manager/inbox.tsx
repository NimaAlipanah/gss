import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Eye, Inbox, Search } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { SectionCard, SLABadge, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { filterManagerOperationalQueue } from "@/lib/manager-scope";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

type OpsFilter = "PENDING" | "RETURNED" | "ALL_OPS";

export default function ManagerInboxPage() {
  const reduceMotion = useReducedMotion();
  const inquiries = useLimsStore((s) => s.inquiries);
  const [query, setQuery] = useState("");
  const [province, setProvince] = useState("all");
  const [opsFilter, setOpsFilter] = useState<OpsFilter>("PENDING");

  const operational = useMemo(
    () => filterManagerOperationalQueue(inquiries, opsFilter),
    [inquiries, opsFilter],
  );

  const pendingCount = useMemo(
    () => filterManagerOperationalQueue(inquiries, "PENDING").length,
    [inquiries],
  );
  const returnedCount = useMemo(
    () => filterManagerOperationalQueue(inquiries, "RETURNED").length,
    [inquiries],
  );

  const provinces = useMemo(
    () => Array.from(new Set(operational.map((i) => i.province))),
    [operational],
  );

  const rows = useMemo(
    () =>
      operational.filter((i) => {
        if (province !== "all" && i.province !== province) return false;
        if (!query.trim()) return true;
        return (
          i.tracking_code.includes(query.trim()) ||
          i.title.includes(query.trim()) ||
          (i.assigned_expert_name ?? "").includes(query.trim())
        );
      }),
    [operational, province, query],
  );

  const nearSlaBreach = operational.filter(
    (i) => i.status === "PENDING" && i.sla_elapsed_hours > 40,
  ).length;
  const frequentReturns = operational.filter((i) => i.revision_count > 3).length;

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">کارتابل تأیید مدیرکل حقوقی</h1>
        <p className="mt-1 text-sm text-muted">
          صف عملیاتی: PENDING (S3) و پیگیری RETURNED (S4) — دامنه ملی · گزارش‌های BI جداگانه S1–S8
        </p>
      </motion.div>

      <motion.div
        className="grid gap-3 sm:grid-cols-3"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <Kpi
          label="در انتظار بررسی (PENDING)"
          value={pendingCount}
          tone="draft"
          reduceMotion={!!reduceMotion}
        />
        <Kpi
          label="نزدیک نقض SLA (>۴۰س)"
          value={nearSlaBreach}
          tone="danger"
          reduceMotion={!!reduceMotion}
        />
        <Kpi
          label="بازگشتی در پیگیری (RETURNED)"
          value={returnedCount}
          tone="warning"
          reduceMotion={!!reduceMotion}
        />
      </motion.div>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard title="فیلتر صف عملیاتی" icon={Search} description="وضعیت · استان ملی · جستجو">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                { id: "PENDING" as const, label: `صف تأیید (${toPersianDigits(pendingCount)})` },
                { id: "RETURNED" as const, label: `پیگیری بازگشتی (${toPersianDigits(returnedCount)})` },
                { id: "ALL_OPS" as const, label: "هر دو (عملیاتی)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOpsFilter(tab.id)}
                className={cn(
                  "rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-medium transition-colors",
                  opsFilter === tab.id
                    ? "border-transparent bg-[color:var(--color-action)] text-white"
                    : "border-border bg-[color:var(--color-background)] text-muted hover:bg-[color:var(--color-brand-soft)]",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی کد، عنوان یا کارشناس"
              className="rounded-[var(--radius-control)] bg-[color:var(--color-background)]"
            />
            <select
              className="h-10 rounded-[var(--radius-control)] border border-border bg-[color:var(--color-background)] px-3 text-sm text-foreground shadow-[var(--elevation-card-shadow)] transition-[border-color,box-shadow] duration-[var(--motion-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
            >
              <option value="all">همه استان‌ها (سطح ملی)</option>
              {provinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            KPI بازبینی مکرر در این صف: {toPersianDigits(frequentReturns)} پرونده با revision &gt; ۳
          </p>
        </SectionCard>
      </motion.div>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard
          title={
            opsFilter === "PENDING"
              ? "صف PENDING"
              : opsFilter === "RETURNED"
                ? "پیگیری RETURNED"
                : "صف عملیاتی PENDING + RETURNED"
          }
          icon={Inbox}
          description={`${toPersianDigits(rows.length)} پرونده در فهرست فیلترشده`}
        >
          {rows.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-border bg-[color:var(--color-background)]/50 px-4 py-10 text-center text-sm text-muted">
              پرونده‌ای در صف عملیاتی نیست.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-[color:var(--color-background)]/40">
              <table className="min-w-full text-sm text-foreground">
                <thead className="sticky top-0 z-10 bg-[color:var(--color-surface-2)] text-[11px] text-muted backdrop-blur">
                  <tr>
                    <th className="px-2.5 py-2 text-right font-medium">کد</th>
                    <th className="px-2.5 py-2 text-right font-medium">عنوان</th>
                    <th className="px-2.5 py-2 text-right font-medium">کارشناس</th>
                    <th className="px-2.5 py-2 text-right font-medium">استان</th>
                    <th className="px-2.5 py-2 text-right font-medium">ویرایش</th>
                    <th className="px-2.5 py-2 text-right font-medium">SLA</th>
                    <th className="px-2.5 py-2 text-right font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <motion.tr
                      key={row.id}
                      transition={hoverTransition}
                      className="border-t border-border align-middle transition-colors duration-[var(--motion-hover)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color:var(--color-brand-soft)]"
                    >
                      <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-[color:var(--color-action)]">
                        {toPersianDigits(row.tracking_code)}
                      </td>
                      <td className="px-2.5 py-2 min-w-[12rem]">
                        <p className="line-clamp-2 font-medium leading-5 text-foreground">{row.title}</p>
                        <div className="mt-1">
                          <StatusBadge status={row.status} showCode />
                        </div>
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-xs text-muted">
                        {row.assigned_expert_name ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-xs text-muted">{row.province}</td>
                      <td className="px-2.5 py-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="tabular-nums text-foreground">
                            {toPersianDigits(row.revision_count)}
                          </span>
                          {row.revision_count > 3 ? (
                            <Badge tone="danger" className="gap-1 px-1.5 py-0.5 text-[10px]">
                              <AlertTriangle className="h-3 w-3" />
                              هشدار اجرایی
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="min-w-[200px] px-2.5 py-2">
                        <SLABadge
                          slaElapsedHours={row.sla_elapsed_hours}
                          totalDaysElapsed={row.total_days_elapsed}
                          mode="manager"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <motion.div
                          whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                          transition={tapTransition}
                          className="inline-flex"
                        >
                          <Link
                            to={`/admin/manager/inquiry/${row.id}`}
                            className={cn(
                              "inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-[color:var(--color-action)] px-3 text-xs font-medium text-white",
                              "shadow-[0_4px_12px_rgb(59_130_246_/_0.28)] transition-[background-color,box-shadow] duration-[var(--motion-hover)]",
                              "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color:var(--color-brand-hover)]",
                            )}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {row.status === "RETURNED" ? "پیگیری بازگشتی" : "بررسی و تصمیم"}
                          </Link>
                        </motion.div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </motion.div>
    </div>
  );
}

function Kpi({
  label,
  value,
  tone = "draft",
  reduceMotion,
}: {
  label: string;
  value: number;
  tone?: "draft" | "warning" | "danger";
  reduceMotion: boolean;
}) {
  const cls = {
    draft: "bg-status-draft-bg text-status-draft-fg",
    warning: "bg-status-warning-bg text-status-warning-fg",
    danger: "bg-status-danger-bg text-status-danger-fg",
  }[tone];

  return (
    <motion.div
      variants={enterFadeUpVariants}
      whileHover={reduceMotion ? undefined : { y: -1 }}
      transition={hoverTransition}
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-4 shadow-[var(--elevation-card-shadow)]",
        "transition-[box-shadow] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
        cls,
      )}
    >
      <p className="text-xs opacity-90">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{toPersianDigits(value)}</p>
    </motion.div>
  );
}
