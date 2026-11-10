import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  RotateCcw,
  Search,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { SectionCard } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import {
  PEYKAR_SYNC_STATUS_LABELS,
  type Attachment,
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
  const peykarLogs = useLimsStore((s) => s.peykarLogs);
  const inquiries = useLimsStore((s) => s.inquiries);
  const retryPeykarSync = useLimsStore((s) => s.retryPeykarSync);
  const cancelPeykarSync = useLimsStore((s) => s.cancelPeykarSync);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const failedLogs = useMemo(
    () =>
      peykarLogs.filter(
        (log) =>
          (log.status === "FAILED" || log.status === "INCOMPLETE_INPUT") && !log.manually_handled,
      ),
    [peykarLogs],
  );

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

  /** Stable selection: keep explicit pick; fall back to first only when none selected. */
  useEffect(() => {
    if (selectedId && failedLogs.some((l) => l.id === selectedId)) return;
    if (selectedId && !failedLogs.some((l) => l.id === selectedId)) {
      setSelectedId(filteredLogs[0]?.id ?? failedLogs[0]?.id ?? null);
      return;
    }
    if (!selectedId && failedLogs[0]) {
      setSelectedId(failedLogs[0].id);
    }
  }, [failedLogs, filteredLogs, selectedId]);

  const selected =
    (selectedId ? failedLogs.find((log) => log.id === selectedId) : null) ?? null;

  const selectedInquiry = selected
    ? inquiries.find((i) => i.id === selected.inquiry_id) ?? null
    : null;

  const payloadDisplay = formatPayloadForDisplay(selected?.payload_json);

  const handleDetails = (logId: string) => {
    setSelectedId(logId);
  };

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

  const handleCopyPayload = async () => {
    if (!payloadDisplay) return;
    try {
      await navigator.clipboard.writeText(payloadDisplay);
      setCopied(true);
      toast("Payload کپی شد.", { tone: "success", durationMs: 2200 });
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("کپی انجام نشد.", { tone: "danger" });
    }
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
            مدیریت تلاش مجدد ارسال و انصراف از ارسال سیستمی برای رکوردهای ناموفق
          </p>
        </div>
        <Badge tone={failedLogs.length > 0 ? "danger" : "safe"} className="px-3 py-1">
          {failedLogs.length > 0
            ? `${toPersianDigits(failedLogs.length)} خطای فعال`
            : "صف خطا خالی است"}
        </Badge>
      </motion.div>

      {message ? (
        <div className="rounded-[var(--radius-card)] border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-status-draft-fg">
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-5">
        <motion.div
          className="xl:col-span-3"
          variants={enterFadeUpVariants}
          initial={reduceMotion ? false : "hidden"}
          animate="show"
          transition={enterTransition}
        >
          <SectionCard
            title="فهرست خطاها"
            icon={Link2}
            description="جستجو و انتخاب ردیف برای مشاهده جزئیات"
            actions={
              <span className="text-[11px] text-muted">
                نمایش {toPersianDigits(filteredLogs.length)} از {toPersianDigits(failedLogs.length)}
              </span>
            }
          >
            <div className="mb-3 relative">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input
                className="h-9 pr-8"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در کد پرگار، پیام یا استعلام"
              />
            </div>

            {filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-slate-100 text-muted">
                  <Link2 className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold">خطای فعالی برای رسیدگی وجود ندارد.</p>
                <p className="text-xs text-muted">
                  {query.trim() ? "عبارت جستجو را تغییر دهید." : "همه رکوردهای ناموفق رسیدگی شده‌اند."}
                </p>
              </div>
            ) : (
              <motion.ul
                className="max-h-[32rem] space-y-2 overflow-y-auto pe-1 scrollbar-thin"
                variants={staggerContainer}
                initial={reduceMotion ? false : "hidden"}
                animate="show"
              >
                {filteredLogs.map((log) => {
                  const inquiry = inquiries.find((i) => i.id === log.inquiry_id);
                  const active = selectedId === log.id;
                  return (
                    <motion.li
                      key={log.id}
                      variants={enterFadeUpVariants}
                      whileHover={reduceMotion ? undefined : { y: -1 }}
                      transition={hoverTransition}
                    >
                      <button
                        type="button"
                        onClick={() => handleDetails(log.id)}
                        className={cn(
                          "w-full rounded-[var(--radius-card)] border px-3 py-3 text-right transition-[border-color,box-shadow,background-color] duration-[var(--motion-hover)]",
                          "shadow-[var(--elevation-card-shadow)]",
                          active
                            ? "border-brand bg-brand-soft/50 shadow-[var(--elevation-card-shadow-hover)] ring-1 ring-brand/25"
                            : "border-border bg-surface [@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/30 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50/80",
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{log.peykar_reference_id}</p>
                            <p className="mt-0.5 text-xs text-muted">
                              استعلام {inquiry?.tracking_code ?? log.inquiry_id} ·{" "}
                              {OPERATION_LABELS[log.operation]}
                            </p>
                          </div>
                          <Badge
                            tone={peykarStatusTone(log.status)}
                            className="min-w-[5.5rem] justify-center px-3 py-1 text-[11px] leading-4"
                          >
                            {PEYKAR_SYNC_STATUS_LABELS[log.status]}
                          </Badge>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">
                          {log.error_message ?? "بدون پیام خطا"}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-muted">
                            تلاش {toPersianDigits(log.attempt_count)} ·{" "}
                            {toPersianDigits(log.created_at_jalali)}
                          </span>
                          <div
                            className="flex flex-wrap gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          >
                            <Button
                              size="sm"
                              variant="outline"
                              type="button"
                              onClick={() => handleDetails(log.id)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              جزئیات
                            </Button>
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
                      </button>
                    </motion.li>
                  );
                })}
              </motion.ul>
            )}
          </SectionCard>
        </motion.div>

        <motion.div
          className="xl:col-span-2"
          variants={enterFadeUpVariants}
          initial={reduceMotion ? false : "hidden"}
          animate="show"
          transition={enterTransition}
        >
          <SectionCard
            className="sticky top-3"
            title="جزئیات خطا و Payload"
            icon={Code2}
            description="نمایش فقط‌خواندنی — بدون تغییر payload"
            actions={
              selected ? (
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" type="button" onClick={() => handleRetry(selected.id)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    type="button"
                    onClick={() => handleCancel(selected.id)}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                </div>
              ) : null
            }
          >
            {!selected ? (
              <div className="flex flex-col items-center gap-2 px-2 py-10 text-center">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-slate-100 text-muted">
                  <Code2 className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold">یک ردیف را انتخاب کنید.</p>
                <p className="text-xs text-muted">جزئیات خطا و JSON در این پنل نمایش داده می‌شود.</p>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted">وضعیت:</span>
                  <Badge
                    tone={peykarStatusTone(selected.status)}
                    className="min-w-[5.5rem] justify-center px-3 py-1 text-[11px] leading-4"
                  >
                    {PEYKAR_SYNC_STATUS_LABELS[selected.status]}
                  </Badge>
                  <Badge tone="neutral">{OPERATION_LABELS[selected.operation]}</Badge>
                </div>

                <MetaRow label="کد پرگار" value={selected.peykar_reference_id} />
                <MetaRow
                  label="کد خطا"
                  value={selected.error_code ?? "—"}
                  valueClassName="font-semibold text-status-danger-fg"
                />
                <MetaRow label="پیام" value={selected.error_message ?? "—"} />
                <MetaRow
                  label="استعلام"
                  value={selectedInquiry?.tracking_code ?? selected.inquiry_id}
                />
                <MetaRow
                  label="تلاش / زمان"
                  value={`${toPersianDigits(selected.attempt_count)} · ${toPersianDigits(selected.created_at_jalali)}`}
                />

                {selectedInquiry && selectedInquiry.attachments.length > 0 ? (
                  <div className="space-y-2 rounded-[var(--radius-card)] border border-border bg-slate-50/60 p-3">
                    <p className="text-xs font-medium text-muted">پیوست / نامه مرتبط</p>
                    <ul className="space-y-2">
                      {selectedInquiry.attachments.map((file) => (
                        <AttachmentRow key={file.id} file={file} reduceMotion={!!reduceMotion} />
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted">Payload (JSON)</p>
                    <motion.div
                      whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                      transition={tapTransition}
                    >
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleCopyPayload}
                        disabled={!payloadDisplay}
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "کپی شد" : "کپی"}
                      </Button>
                    </motion.div>
                  </div>
                  <pre
                    className="max-h-80 overflow-auto rounded-[var(--radius-card)] bg-slate-950 p-3 text-xs leading-6 text-slate-100 shadow-inner scrollbar-thin"
                    dir="ltr"
                  >
                    {payloadDisplay}
                  </pre>
                </div>
              </div>
            )}
          </SectionCard>
        </motion.div>
      </div>
    </div>
  );
}

function MetaRow({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <p className="leading-6">
      <span className="text-muted">{label}: </span>
      <span className={valueClassName}>{value}</span>
    </p>
  );
}

function AttachmentRow({
  file,
  reduceMotion,
}: {
  file: Attachment;
  reduceMotion: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface px-2.5 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
          <FileText className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">{file.file_name}</p>
          <p className="text-[11px] text-muted">
            {toPersianDigits(file.size_kb)} کیلوبایت
            {file.mime_type ? ` · ${file.mime_type}` : ""}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-1.5">
        <motion.a
          href={file.file_url}
          target="_blank"
          rel="noreferrer"
          whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
          transition={tapTransition}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2 text-[11px] font-medium hover:bg-slate-50"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          پیش‌نمایش
        </motion.a>
        <motion.a
          href={file.file_url}
          download={file.file_name}
          whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
          transition={tapTransition}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2 text-[11px] font-medium hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          دانلود
        </motion.a>
      </div>
    </li>
  );
}

/** Pretty-print for display only — never writes back to store. */
function formatPayloadForDisplay(raw?: string): string {
  const fallback = '{\n  "message": "payload unavailable"\n}';
  if (!raw) return fallback;
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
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
