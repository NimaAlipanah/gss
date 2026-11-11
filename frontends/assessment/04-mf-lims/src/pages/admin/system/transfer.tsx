import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronsUpDown,
  ClipboardList,
  ListChecks,
  ScrollText,
  Search,
  Users,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { SectionCard, StatusBadge } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
} from "@/components/ui/motion-presets";
import { PersianTextField } from "@/components/ui/persian-text-field";
import { toast } from "@/components/ui/toast";
import { displayInquiryTitle } from "@/lib/admin-privacy";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

const OPEN = new Set(["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"]);

type ExpertOption = {
  id: string;
  full_name: string;
  province: string;
};

export default function CartableTransferPage() {
  const reduceMotion = useReducedMotion();
  const staffDirectory = useLimsStore((s) => s.staffDirectory);
  const inquiries = useLimsStore((s) => s.inquiries);
  const transferCartable = useLimsStore((s) => s.transferCartable);
  const auditLogs = useLimsStore((s) => s.auditLogs);
  const currentRole = useLimsStore((s) => s.currentUser.role);

  const experts = useMemo(
    () => staffDirectory.filter((s) => s.role === "ROLE_EXPERT" && s.is_active !== false),
    [staffDirectory],
  );

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [mode, setMode] = useState<"all" | "selected">("all");
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const fromExpert = experts.find((e) => e.id === fromId) ?? null;
  const toExpert = experts.find((e) => e.id === toId) ?? null;

  const fromTickets = useMemo(
    () =>
      inquiries.filter(
        (i) => i.assigned_expert_id === fromId && !i.is_archived && OPEN.has(i.status),
      ),
    [inquiries, fromId],
  );

  const selectedCount = Object.values(selected).filter(Boolean).length;
  const transferAudits = auditLogs
    .filter((a) => a.action === "TRANSFER_CARTABLE")
    .slice(0, 12);

  const reasonTooShort = reason.trim().length > 0 && reason.trim().length < 10;

  const runTransfer = () => {
    const errs: string[] = [];
    if (!fromId) errs.push("کارشناس مبدأ را انتخاب کنید.");
    if (!toId) errs.push("کارشناس مقصد را انتخاب کنید.");
    if (reason.trim().length < 10) errs.push("علت انتقال حداقل ۱۰ کاراکتر باشد.");
    const ids =
      mode === "all"
        ? ("all" as const)
        : Object.entries(selected)
            .filter(([, v]) => v)
            .map(([id]) => id);
    if (mode === "selected" && (Array.isArray(ids) ? ids.length === 0 : false)) {
      errs.push("حداقل یک پرونده را برای انتقال انتخاب کنید.");
    }
    if (errs.length) {
      setErrors(errs);
      return;
    }
    setErrors([]);
    setConfirmOpen(true);
  };

  const confirmDescription = [
    fromExpert ? `از «${fromExpert.full_name}»` : null,
    toExpert ? `به «${toExpert.full_name}»` : null,
    mode === "all"
      ? `${toPersianDigits(fromTickets.length)} پرونده باز`
      : `${toPersianDigits(selectedCount)} پرونده انتخاب‌شده`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <h1 className="text-xl font-bold sm:text-2xl">موتور انتقال کارتابل</h1>
        <p className="mt-1 text-sm text-muted">
          انتقال پرونده‌های باز بین کارشناسان حقوقی با ثبت کامل ممیزی
        </p>
      </motion.div>

      <FormAlert errors={errors} />

      <motion.div
        className="grid gap-4 lg:grid-cols-2"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <motion.div variants={enterFadeUpVariants}>
          <SectionCard title="کارشناس مبدأ" icon={Users} description="انتخاب مبدأ از فهرست کارشناسان فعال">
            <ExpertCombobox
              label="مبدأ"
              options={experts}
              value={fromId}
              onChange={(id) => {
                setFromId(id);
                setSelected({});
              }}
              excludeId={toId}
              placeholder="جستجو و انتخاب کارشناس مبدأ"
              reduceMotion={!!reduceMotion}
            />
            {fromId ? (
              <p className="mt-2 text-xs text-muted">
                پرونده‌های باز قابل انتقال:{" "}
                <span className="font-semibold text-foreground">
                  {toPersianDigits(fromTickets.length)}
                </span>
              </p>
            ) : null}
          </SectionCard>
        </motion.div>

        <motion.div variants={enterFadeUpVariants}>
          <SectionCard title="کارشناس مقصد" icon={ArrowLeftRight} description="مقصد باید با مبدأ متفاوت باشد">
            <ExpertCombobox
              label="مقصد"
              options={experts}
              value={toId}
              onChange={setToId}
              excludeId={fromId}
              placeholder="جستجو و انتخاب کارشناس مقصد"
              reduceMotion={!!reduceMotion}
            />
            {fromId && toId && fromId === toId ? (
              <p className="mt-2 text-xs text-status-danger-fg">مبدأ و مقصد نمی‌توانند یکسان باشند.</p>
            ) : null}
          </SectionCard>
        </motion.div>
      </motion.div>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard title="محدوده انتقال" icon={ListChecks} description="همه پرونده‌های باز یا انتخاب موردی">
          <ModeSegmented
            value={mode}
            onChange={setMode}
            allCount={fromTickets.length}
            selectedCount={selectedCount}
          />

          <AnimatePresence initial={false} mode="wait">
            {mode === "selected" ? (
              <motion.div
                key="selected-table"
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 4 }}
                transition={enterTransition}
                className="mt-3 max-h-72 overflow-y-auto rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] scrollbar-thin"
              >
                {fromTickets.length === 0 ? (
                  <EmptyBlock
                    icon={ClipboardList}
                    title="پرونده بازی یافت نشد"
                    detail={
                      fromId
                        ? "برای این کارشناس مبدأ پرونده باز قابل انتقالی وجود ندارد."
                        : "ابتدا کارشناس مبدأ را انتخاب کنید."
                    }
                  />
                ) : (
                  <table className="min-w-full text-sm text-[color:var(--color-foreground)]">
                    <thead className="sticky top-0 z-10 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-xs text-[color:var(--color-muted)] backdrop-blur-sm">
                      <tr>
                        <th className="px-3 py-2 text-right">انتخاب</th>
                        <th className="px-3 py-2 text-right">کد</th>
                        <th className="px-3 py-2 text-right">عنوان</th>
                        <th className="px-3 py-2 text-right">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fromTickets.map((row) => (
                        <tr
                          key={row.id}
                          className="border-t border-[color:var(--color-border)] transition-colors duration-[var(--motion-hover)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color:var(--color-surface-2)]/80"
                        >
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={Boolean(selected[row.id])}
                              onChange={(e) =>
                                setSelected((prev) => ({ ...prev, [row.id]: e.target.checked }))
                              }
                              className="h-4 w-4 accent-[var(--color-brand)]"
                              aria-label={`انتخاب ${row.tracking_code}`}
                            />
                          </td>
                          <td className="px-3 py-2 font-medium text-brand">
                            {toPersianDigits(row.tracking_code)}
                          </td>
                          <td className="px-3 py-2">{displayInquiryTitle(currentRole, row.title)}</td>
                          <td className="px-3 py-2">
                            <StatusBadge status={row.status} showCode />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="mt-4 space-y-3">
            <PersianTextField
              label="علت انتقال"
              required
              value={reason}
              onChange={setReason}
              placeholder="توضیح اداری علت انتقال کارتابل"
              invalid={reasonTooShort}
              error={reasonTooShort ? "علت انتقال حداقل ۱۰ کاراکتر الزامی است." : undefined}
              hint="حداقل ۱۰ کاراکتر · ثبت در ممیزی الزامی است"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {fromExpert ? <Badge tone="draft">{fromExpert.full_name}</Badge> : null}
                {toExpert ? <Badge tone="safe">← {toExpert.full_name}</Badge> : null}
                <Badge tone="neutral">
                  {mode === "all"
                    ? `همه · ${toPersianDigits(fromTickets.length)}`
                    : `موردی · ${toPersianDigits(selectedCount)}`}
                </Badge>
              </div>
              <motion.div
                whileTap={reduceMotion ? undefined : { scale: TAP_SCALE }}
                transition={tapTransition}
              >
                <Button type="button" onClick={runTransfer}>
                  <ArrowLeftRight className="h-4 w-4" />
                  اجرای انتقال
                </Button>
              </motion.div>
            </div>
          </div>
        </SectionCard>
      </motion.div>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard title="رد ممیزی انتقال‌های اخیر" icon={ScrollText} description="لاگ TRANSFER_CARTABLE">
          {transferAudits.length === 0 ? (
            <EmptyBlock
              icon={ScrollText}
              title="هنوز انتقالی ثبت نشده است"
              detail="پس از تأیید و اجرای انتقال، ردیف‌های ممیزی اینجا نمایش داده می‌شوند."
            />
          ) : (
            <ul className="space-y-2 text-sm">
              {transferAudits.map((log) => (
                <motion.li
                  key={log.id}
                  whileHover={reduceMotion ? undefined : { y: -1 }}
                  transition={hoverTransition}
                  className={cn(
                    "rounded-[var(--radius-card)] border border-border bg-surface-2/40 px-3 py-2",
                    "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                    "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                  )}
                >
                  <p className="font-medium">{log.details}</p>
                  <p className="mt-1 text-xs text-muted">
                    {toPersianDigits(log.created_at_jalali)} · {log.actor_name}
                  </p>
                </motion.li>
              ))}
            </ul>
          )}
        </SectionCard>
      </motion.div>

      <ConfirmModal
        open={confirmOpen}
        title="تأیید انتقال کارتابل"
        description={
          confirmDescription
            ? `این اقدام پرونده‌های انتخاب‌شده را منتقل می‌کند. ${confirmDescription}`
            : "این اقدام پرونده‌های انتخاب‌شده را به کارشناس مقصد منتقل می‌کند."
        }
        confirmLabel="تأیید انتقال"
        danger
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          const ids =
            mode === "all"
              ? ("all" as const)
              : Object.entries(selected)
                  .filter(([, v]) => v)
                  .map(([id]) => id);
          const result = transferCartable({
            fromExpertId: fromId,
            toExpertId: toId,
            inquiryIds: ids,
            reason,
          });
          if (!result.ok) {
            setErrors([result.message]);
            return;
          }
          toast(result.message);
          setSelected({});
          setReason("");
        }}
      />
    </div>
  );
}

function ModeSegmented({
  value,
  onChange,
  allCount,
  selectedCount,
}: {
  value: "all" | "selected";
  onChange: (mode: "all" | "selected") => void;
  allCount: number;
  selectedCount: number;
}) {
  return (
    <div
      className="inline-flex rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] p-0.5 shadow-[var(--elevation-card-shadow)]"
      role="group"
      aria-label="محدوده انتقال"
    >
      <button
        type="button"
        onClick={() => onChange("all")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-xs font-medium transition-colors duration-[var(--motion-hover)]",
          value === "all"
            ? "bg-[color:var(--color-action)] text-[color:var(--color-brand-foreground)]"
            : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-foreground)]",
        )}
      >
        همه پرونده‌های باز
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px]",
            value === "all"
              ? "bg-[color:var(--color-foreground)]/15"
              : "bg-[color:var(--color-surface-2)]",
          )}
        >
          {toPersianDigits(allCount)}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onChange("selected")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-xs font-medium transition-colors duration-[var(--motion-hover)]",
          value === "selected"
            ? "bg-[color:var(--color-action)] text-[color:var(--color-brand-foreground)]"
            : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-foreground)]",
        )}
      >
        انتخاب موردی
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px]",
            value === "selected"
              ? "bg-[color:var(--color-foreground)]/15"
              : "bg-[color:var(--color-surface-2)]",
          )}
        >
          {toPersianDigits(selectedCount)}
        </span>
      </button>
    </div>
  );
}

function ExpertCombobox({
  label,
  options,
  value,
  onChange,
  excludeId,
  placeholder,
  reduceMotion,
}: {
  label: string;
  options: ExpertOption[];
  value: string;
  onChange: (id: string) => void;
  excludeId?: string;
  placeholder: string;
  reduceMotion: boolean;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((o) => o.id === value) ?? null;
  const filtered = options.filter((e) => {
    if (excludeId && e.id === excludeId) return false;
    if (!query) return true;
    return e.full_name.includes(query) || e.province.includes(query);
  });

  useEffect(() => {
    if (!open) return;
    const onDoc = (ev: MouseEvent) => {
      if (!rootRef.current?.contains(ev.target as Node)) setOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)]",
          "shadow-[var(--elevation-card-shadow)] transition-[border-color,box-shadow] duration-[var(--motion-hover)]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30",
          open && "border-[color:var(--color-action)]/40 shadow-[var(--elevation-card-shadow-hover)]",
        )}
      >
        <span className={cn("truncate text-right", !selected && "text-[color:var(--color-muted)]")}>
          {selected ? (
            <>
              {selected.full_name}
              <span className="mr-2 text-xs text-[color:var(--color-muted)]">{selected.province}</span>
            </>
          ) : (
            placeholder
          )}
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-[color:var(--color-muted)]" />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            id={listId}
            role="listbox"
            aria-label={label}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
            transition={enterTransition}
            className={cn(
              "absolute z-20 mt-1.5 w-full overflow-hidden rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]",
              "shadow-[var(--elevation-card-shadow-hover)]",
            )}
          >
            <div className="border-b border-[color:var(--color-border)] p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--color-muted)]" />
                <Input
                  className="h-9 bg-[color:var(--color-background)] pr-8"
                  placeholder="جستجوی نام یا استان"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className="max-h-56 space-y-0.5 overflow-y-auto p-1 scrollbar-thin">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[color:var(--color-muted)]">نتیجه‌ای یافت نشد.</p>
              ) : (
                filtered.map((e) => {
                  const active = value === e.id;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onChange(e.id);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm transition-colors duration-[var(--motion-hover)]",
                        active
                          ? "bg-[color:var(--color-action)] text-[color:var(--color-brand-foreground)]"
                          : "hover:bg-[color:var(--color-surface-2)]",
                      )}
                    >
                      <span className="truncate text-right">{e.full_name}</span>
                      <span className="flex shrink-0 items-center gap-1.5 text-xs opacity-80">
                        {e.province}
                        {active ? <Check className="h-3.5 w-3.5" /> : null}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function EmptyBlock({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof ScrollText;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)]">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-[color:var(--color-foreground)]">{title}</p>
      <p className="max-w-sm text-xs leading-5 text-[color:var(--color-muted)]">{detail}</p>
    </div>
  );
}
