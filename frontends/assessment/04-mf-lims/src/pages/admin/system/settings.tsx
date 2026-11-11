import { useState } from "react";
import { BellRing, Loader2, Save, Timer } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { SectionCard } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TAP_SCALE,
  enterFadeUpVariants,
  enterTransition,
  hoverTransition,
  staggerContainer,
  tapTransition,
  toastMotion,
} from "@/components/ui/motion-presets";
import { toast } from "@/components/ui/toast";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

/** PRD defaults — copy/UX only; values come from store draft. */
const PRD = {
  expert_sla_hours: 72,
  manager_sla_hours: 48,
  total_cycle_days: 30,
} as const;

export default function SystemSettingsPage() {
  const reduceMotion = useReducedMotion();
  const settings = useLimsStore((s) => s.systemSettings);
  const updateSystemSettings = useLimsStore((s) => s.updateSystemSettings);
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const handleSave = () => {
    if (saving) return;
    setSaving(true);
    const result = updateSystemSettings(draft);
    setFlash(result.message);
    toast(result.message, { tone: result.ok ? "success" : "danger" });
    window.setTimeout(() => {
      setSaving(false);
      setFlash(null);
    }, 420);
  };

  const chips = [
    {
      key: "expert",
      label: "کارشناسی",
      value: `${toPersianDigits(draft.expert_sla_hours)}س`,
      prd: `${toPersianDigits(PRD.expert_sla_hours)}س`,
      matches: draft.expert_sla_hours === PRD.expert_sla_hours,
    },
    {
      key: "manager",
      label: "مدیرکل",
      value: `${toPersianDigits(draft.manager_sla_hours)}س`,
      prd: `${toPersianDigits(PRD.manager_sla_hours)}س`,
      matches: draft.manager_sla_hours === PRD.manager_sla_hours,
    },
    {
      key: "cycle",
      label: "کل چرخه",
      value: `${toPersianDigits(draft.total_cycle_days)}روز`,
      prd: `${toPersianDigits(PRD.total_cycle_days)}روز`,
      matches: draft.total_cycle_days === PRD.total_cycle_days,
    },
    {
      key: "session",
      label: "نشست",
      value: `${toPersianDigits(draft.session_timeout_minutes)}د`,
      prd: null,
      matches: true,
    },
    {
      key: "calendar",
      label: "تقویم",
      value: draft.calendar_mode === "business" ? "کاری" : "پیوسته",
      prd: null,
      matches: true,
    },
    {
      key: "escalation",
      label: "تشدید",
      value: draft.auto_escalation_enabled ? "فعال" : "خاموش",
      prd: null,
      matches: draft.auto_escalation_enabled,
    },
  ];

  return (
    <div className="space-y-5">
      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <h1 className="text-xl font-bold sm:text-2xl">تنظیمات سیستم و تایمرهای SLA</h1>
        <p className="mt-1 text-sm text-muted">
          پیکربندی مهلت‌ها، نشست و قواعد تشدید خودکار · پیش‌فرض PRD: کارشناسی{" "}
          {toPersianDigits(PRD.expert_sla_hours)}س · مدیرکل {toPersianDigits(PRD.manager_sla_hours)}س ·
          کل {toPersianDigits(PRD.total_cycle_days)}روز
        </p>
      </motion.div>

      {/* Live summary chips */}
      <motion.div
        className="flex flex-wrap gap-2"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        aria-live="polite"
      >
        {chips.map((chip) => (
          <motion.div key={chip.key} variants={enterFadeUpVariants}>
            <Badge
              tone={
                chip.key === "escalation"
                  ? chip.matches
                    ? "safe"
                    : "neutral"
                  : chip.matches
                    ? "draft"
                    : "warning"
              }
              className="gap-1.5 px-2.5 py-1 text-[11px]"
            >
              <span className="font-medium opacity-80">{chip.label}</span>
              <span className="font-semibold">{chip.value}</span>
              {chip.prd && !chip.matches ? (
                <span className="opacity-60">/ PRD {chip.prd}</span>
              ) : null}
            </Badge>
          </motion.div>
        ))}
      </motion.div>

      <AnimatePresence>
        {flash ? (
          <motion.div
            key="flash"
            {...(reduceMotion ? {} : toastMotion)}
            className="rounded-[var(--radius-card)] border border-[color:var(--color-ok)]/30 bg-[color:var(--color-ok-bg)] px-3 py-2 text-sm text-status-safe-fg"
          >
            {flash}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard title="پارامترهای SLA" icon={Timer} description="فرم فشردهٔ مهلت‌ها و رفتار تشدید">
          <div className="grid gap-3 md:grid-cols-2">
            <NumberField
              label="مهلت کارشناس (ساعت)"
              hint={`پیش‌فرض PRD: ${toPersianDigits(PRD.expert_sla_hours)} ساعت`}
              value={draft.expert_sla_hours}
              onChange={(v) => setDraft((d) => ({ ...d, expert_sla_hours: v }))}
            />
            <NumberField
              label="مهلت مدیرکل (ساعت)"
              hint={`پیش‌فرض PRD: ${toPersianDigits(PRD.manager_sla_hours)} ساعت`}
              value={draft.manager_sla_hours}
              onChange={(v) => setDraft((d) => ({ ...d, manager_sla_hours: v }))}
            />
            <NumberField
              label="مهلت کل چرخه (روز)"
              hint={`پیش‌فرض PRD: ${toPersianDigits(PRD.total_cycle_days)} روز`}
              value={draft.total_cycle_days}
              onChange={(v) => setDraft((d) => ({ ...d, total_cycle_days: v }))}
            />
            <NumberField
              label="انقضای نشست (دقیقه)"
              value={draft.session_timeout_minutes}
              onChange={(v) => setDraft((d) => ({ ...d, session_timeout_minutes: v }))}
            />
            <NumberField
              label="سقف حجم پیوست (مگابایت)"
              hint="پیش‌فرض ۱۰ · حداکثر مجاز ۲۰"
              value={draft.maxAttachmentSizeMB ?? 10}
              onChange={(v) =>
                setDraft((d) => ({ ...d, maxAttachmentSizeMB: Math.min(20, Math.max(1, v)) }))
              }
            />

            <label className="space-y-1.5 text-sm md:col-span-2">
              <span className="font-medium">مبنای ساعت</span>
              <select
                className="h-10 w-full rounded-[var(--radius-control)] border border-border bg-[color:var(--color-background)] px-3 text-sm text-foreground shadow-[var(--elevation-card-shadow)] transition-[border-color,box-shadow] duration-[var(--motion-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30"
                value={draft.calendar_mode}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    calendar_mode: e.target.value as "continuous" | "business",
                  }))
                }
              >
                <option value="continuous">تقویمی پیوسته</option>
                <option value="business">ساعت کاری (کسر تعطیل)</option>
              </select>
            </label>

            <div className="md:col-span-2">
              <EscalationSwitch
                checked={draft.auto_escalation_enabled}
                onChange={(checked) =>
                  setDraft((d) => ({ ...d, auto_escalation_enabled: checked }))
                }
                reduceMotion={!!reduceMotion}
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <motion.div
              whileTap={reduceMotion || saving ? undefined : { scale: TAP_SCALE }}
              transition={tapTransition}
            >
              <Button type="button" onClick={handleSave} disabled={saving} className="min-w-[9.5rem]">
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال ذخیره…
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    ذخیره تنظیمات
                  </>
                )}
              </Button>
            </motion.div>
          </div>
        </SectionCard>
      </motion.div>

      <motion.div
        className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4"
        variants={staggerContainer}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
      >
        <Info
          label="مهلت کارشناس"
          value={`${toPersianDigits(settings.expert_sla_hours)} ساعت`}
          reduceMotion={!!reduceMotion}
        />
        <Info
          label="مهلت مدیرکل"
          value={`${toPersianDigits(settings.manager_sla_hours)} ساعت`}
          reduceMotion={!!reduceMotion}
        />
        <Info
          label="مهلت کل"
          value={`${toPersianDigits(settings.total_cycle_days)} روز`}
          reduceMotion={!!reduceMotion}
        />
        <Info
          label="نشست"
          value={`${toPersianDigits(settings.session_timeout_minutes)} دقیقه`}
          reduceMotion={!!reduceMotion}
        />
      </motion.div>
    </div>
  );
}

function NumberField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <Input
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="rounded-[var(--radius-control)] bg-[color:var(--color-background)]"
      />
      {hint ? <span className="block text-[11px] text-muted">{hint}</span> : null}
    </label>
  );
}

function EscalationSwitch({
  checked,
  onChange,
  reduceMotion,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  reduceMotion: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface-2/60 px-3 py-3 text-right",
        "shadow-[var(--elevation-card-shadow)] transition-[border-color,box-shadow,background-color] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/30 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
        checked && "border-brand/25 bg-brand-soft/40",
      )}
    >
      <span className="flex min-w-0 items-start gap-2.5">
        <span
          className={cn(
            "mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)]",
            checked ? "bg-brand/10 text-brand" : "bg-surface-2 text-muted",
          )}
        >
          <BellRing className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">تشدید / هشدار خودکار</span>
          <span className="mt-0.5 block text-xs leading-5 text-muted">
            فعال‌سازی تشدید/هشدار خودکار پس از نقض SLA
          </span>
        </span>
      </span>

      <span
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-[var(--motion-hover)]",
          checked ? "bg-brand" : "bg-[color:var(--color-border)]",
        )}
      >
        <motion.span
          className="absolute top-0.5 h-5 w-5 rounded-full bg-[color:var(--color-brand-foreground)] shadow-sm"
          animate={{ left: checked ? "1.375rem" : "0.125rem" }}
          transition={reduceMotion ? { duration: 0 } : hoverTransition}
        />
      </span>
    </button>
  );
}

function Info({
  label,
  value,
  reduceMotion,
}: {
  label: string;
  value: string;
  reduceMotion: boolean;
}) {
  return (
    <motion.div
      variants={enterFadeUpVariants}
      transition={hoverTransition}
      whileHover={reduceMotion ? undefined : { y: -1 }}
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-surface p-3",
        "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
      )}
    >
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </motion.div>
  );
}
