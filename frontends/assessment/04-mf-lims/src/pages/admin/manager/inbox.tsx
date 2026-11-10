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
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

export default function ManagerInboxPage() {
  const reduceMotion = useReducedMotion();
  const inquiries = useLimsStore((s) => s.inquiries);
  const [query, setQuery] = useState("");
  const [province, setProvince] = useState("all");

  const pending = useMemo(
    () => inquiries.filter((i) => i.status === "PENDING" && !i.is_archived),
    [inquiries],
  );

  const provinces = useMemo(
    () => Array.from(new Set(pending.map((i) => i.province))),
    [pending],
  );

  const rows = useMemo(
    () =>
      pending.filter((i) => {
        if (province !== "all" && i.province !== province) return false;
        if (!query.trim()) return true;
        return (
          i.tracking_code.includes(query.trim()) ||
          i.title.includes(query.trim()) ||
          (i.assigned_expert_name ?? "").includes(query.trim())
        );
      }),
    [pending, province, query],
  );

  const nearSlaBreach = pending.filter((i) => i.sla_elapsed_hours > 40).length;
  const frequentReturns = pending.filter((i) => i.revision_count > 3).length;

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <h1 className="text-xl font-bold sm:text-2xl">کارتابل تأیید مدیرکل حقوقی</h1>
        <p className="mt-1 text-sm text-muted">
          پرونده‌های PENDING با SLA چهل‌وهشت‌ساعته و کنترل revision_count
        </p>
      </motion.div>

      <motion.div
        className="grid gap-3 sm:grid-cols-3"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <Kpi
          label="در انتظار بررسی"
          value={pending.length}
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
          label="بازگشت مکرر (>۳)"
          value={frequentReturns}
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
        <SectionCard title="فیلتر صف تأیید" icon={Search} description="جستجو کد/عنوان/کارشناس و استان">
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی کد، عنوان یا کارشناس"
              className="rounded-[var(--radius-control)]"
            />
            <select
              className="h-10 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm shadow-[var(--elevation-card-shadow)] transition-[border-color,box-shadow] duration-[var(--motion-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
            >
              <option value="all">همه استان‌ها</option>
              {provinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </SectionCard>
      </motion.div>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard
          title="صف PENDING"
          icon={Inbox}
          description={`${toPersianDigits(rows.length)} پرونده در فهرست فیلترشده`}
        >
          {rows.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
              پرونده‌ای در صف تأیید نیست.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border">
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50/95 text-[11px] text-muted backdrop-blur">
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
                      whileHover={reduceMotion ? undefined : { backgroundColor: "rgba(241,245,249,0.85)" }}
                      transition={hoverTransition}
                      className="border-t border-border align-middle"
                    >
                      <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-brand">
                        {toPersianDigits(row.tracking_code)}
                      </td>
                      <td className="px-2.5 py-2 min-w-[12rem]">
                        <p className="line-clamp-2 font-medium leading-5">{row.title}</p>
                        <div className="mt-1">
                          <StatusBadge status={row.status} showCode />
                        </div>
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-xs">
                        {row.assigned_expert_name ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-xs">{row.province}</td>
                      <td className="px-2.5 py-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="tabular-nums">{toPersianDigits(row.revision_count)}</span>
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
                              "inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-brand/30 bg-surface px-3 text-xs font-medium text-brand",
                              "shadow-[var(--elevation-card-shadow)] transition-[background-color,box-shadow] duration-[var(--motion-hover)]",
                              "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-blue-50 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                            )}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            بررسی و تصمیم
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
        "rounded-[var(--radius-card)] border border-border p-4 shadow-[var(--elevation-card-shadow)]",
        "transition-[box-shadow] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
        cls,
      )}
    >
      <p className="text-xs opacity-80">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight">{toPersianDigits(value)}</p>
    </motion.div>
  );
}
