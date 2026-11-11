import { useMemo, useState } from "react";
import { Ban, Link2, RotateCcw, Search } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { SectionCard } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
} from "@/components/ui/motion-presets";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { filterPeykarLogsForExpert, isPeykarErrorStatus } from "@/lib/peykar-scope";
import { toPersianDigits } from "@/lib/persian";
import { useLimsStore } from "@/store/lims-store";
import {
  PEYKAR_SYNC_STATUS_LABELS,
  type PeykarSyncLog,
  type PeykarSyncStatus,
} from "@/types";

const OPERATION_LABELS: Record<PeykarSyncLog["operation"], string> = {
  INBOUND_LETTER: "ورودی نامه",
  OUTBOUND_RESPONSE: "خروجی پاسخ",
  RETRY: "تلاش مجدد",
  CANCEL: "انصراف",
};

export default function ExpertPeykarErrorsPage() {
  const reduceMotion = useReducedMotion();
  const user = useLimsStore((s) => s.currentUser);
  const peykarLogs = useLimsStore((s) => s.peykarLogs);
  const inquiries = useLimsStore((s) => s.inquiries);
  const retryPeykarSync = useLimsStore((s) => s.retryPeykarSync);
  const cancelPeykarSync = useLimsStore((s) => s.cancelPeykarSync);

  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const failedLogs = useMemo(() => {
    if (user.role === "ROLE_EXPERT") {
      return filterPeykarLogsForExpert(peykarLogs, inquiries, user.id, user.province);
    }
    return peykarLogs.filter(
      (log) => isPeykarErrorStatus(log.status) && !log.manually_handled,
    );
  }, [peykarLogs, inquiries, user.id, user.province, user.role]);

  const filteredLogs = useMemo(() => {
    const q = query.trim();
    if (!q) return failedLogs;
    return failedLogs.filter((log) => {
      const inquiry = inquiries.find((i) => i.id === log.inquiry_id);
      const hay = [
        log.peykar_reference_id,
        log.error_message ?? "",
        log.error_code ?? "",
        inquiry?.tracking_code ?? log.inquiry_id,
        PEYKAR_SYNC_STATUS_LABELS[log.status],
        OPERATION_LABELS[log.operation],
      ].join(" ");
      return hay.includes(q);
    });
  }, [failedLogs, inquiries, query]);

  const handleRetry = (logId: string) => {
    const result = retryPeykarSync(logId);
    setMessage(result.message);
    toast(result.message, { tone: result.ok ? "success" : "danger" });
  };

  const handleCancel = (logId: string) => {
    const result = cancelPeykarSync(logId);
    setMessage(result.message);
    toast(result.message, { tone: "warning" });
  };

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">خطاهای همگام‌سازی پرگار</h1>
          <p className="mt-1 text-sm text-muted">
            تلاش مجدد یا انصراف سیستمی برای رکوردهای ناموفق حوزه شما
          </p>
        </div>
        <Badge tone={failedLogs.length > 0 ? "danger" : "safe"} className="px-3 py-1">
          {failedLogs.length > 0
            ? `${toPersianDigits(failedLogs.length)} خطای فعال`
            : "صف خطا خالی است"}
        </Badge>
      </motion.div>

      {message ? (
        <div className="rounded-[var(--radius-card)] border border-[color:var(--color-info)]/30 bg-[color:var(--color-info-bg)] px-3 py-2 text-sm text-[color:var(--color-info-fg)]">
          {message}
        </div>
      ) : null}

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard
          title="فهرست خطاها"
          icon={Link2}
          description="فقط پرونده‌های تخصیص‌یافته به شما یا بدون مسئول در استان حوزه"
          actions={
            <span className="text-[11px] text-muted">
              نمایش {toPersianDigits(filteredLogs.length)} از {toPersianDigits(failedLogs.length)}
            </span>
          }
        >
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              className="h-9 bg-[color:var(--color-background)] pr-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در کد پرگار، پیام یا استعلام"
            />
          </div>

          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border bg-[color:var(--color-background)]/50 px-4 py-12 text-center">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-surface-2 text-muted">
                <Link2 className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-foreground">خطای فعالی برای رسیدگی وجود ندارد.</p>
              <p className="text-xs text-muted">
                {query.trim() ? "عبارت جستجو را تغییر دهید." : "همه رکوردهای ناموفق رسیدگی شده‌اند."}
              </p>
            </div>
          ) : (
            <motion.ul
              className="space-y-2"
              variants={staggerContainer}
              initial={reduceMotion ? false : "hidden"}
              animate="show"
            >
              {filteredLogs.map((log) => {
                const inquiry = inquiries.find((i) => i.id === log.inquiry_id);
                return (
                  <motion.li
                    key={log.id}
                    variants={enterFadeUpVariants}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    transition={hoverTransition}
                    className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-background)]/55 px-3 py-3 shadow-[var(--elevation-card-shadow)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{log.peykar_reference_id}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          استعلام {toPersianDigits(inquiry?.tracking_code ?? log.inquiry_id)} ·{" "}
                          {OPERATION_LABELS[log.operation]}
                          {log.error_code ? ` · ${log.error_code}` : ""}
                        </p>
                      </div>
                      <Badge
                        tone={peykarStatusTone(log.status)}
                        className="min-w-[5.5rem] justify-center px-3 py-1 text-[11px] leading-4"
                      >
                        {PEYKAR_SYNC_STATUS_LABELS[log.status]}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-muted">
                      {log.error_message ?? "بدون پیام خطا"}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-muted">
                        تلاش {toPersianDigits(log.attempt_count)} ·{" "}
                        {toPersianDigits(log.created_at_jalali)}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" type="button" onClick={() => handleRetry(log.id)}>
                          <RotateCcw className="h-3.5 w-3.5" />
                          تلاش مجدد
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          type="button"
                          onClick={() => handleCancel(log.id)}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          انصراف سیستمی
                        </Button>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </SectionCard>
      </motion.div>
    </div>
  );
}

function peykarStatusTone(
  status: PeykarSyncStatus,
): "danger" | "warning" | "safe" | "draft" | "neutral" {
  switch (status) {
    case "FAILED":
      return "danger";
    case "INCOMPLETE_INPUT":
      return "warning";
    case "SYNCED":
      return "safe";
    case "QUEUED":
      return "draft";
    default:
      return "neutral";
  }
}
