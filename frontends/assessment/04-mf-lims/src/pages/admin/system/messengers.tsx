import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy, MessageCircle, Radio } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

type MessengerDraft = {
  shad_enabled: boolean;
  shad_webhook: string;
  bale_enabled: boolean;
  bale_webhook: string;
};

type ChannelKey = "shad" | "bale";

export default function SystemMessengersPage() {
  const settings = useLimsStore((s) => s.systemSettings);
  const updateSystemSettings = useLimsStore((s) => s.updateSystemSettings);
  const [draft, setDraft] = useState<MessengerDraft>({
    shad_enabled: settings.shad_enabled,
    shad_webhook: settings.shad_webhook,
    bale_enabled: settings.bale_enabled,
    bale_webhook: settings.bale_webhook,
  });
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<ChannelKey | null>(null);

  const dirty = useMemo(
    () =>
      draft.shad_enabled !== settings.shad_enabled ||
      draft.shad_webhook !== settings.shad_webhook ||
      draft.bale_enabled !== settings.bale_enabled ||
      draft.bale_webhook !== settings.bale_webhook,
    [draft, settings],
  );

  const save = () => {
    const result = updateSystemSettings(draft);
    setMessage(result.message);
  };

  const reset = () => {
    setDraft({
      shad_enabled: settings.shad_enabled,
      shad_webhook: settings.shad_webhook,
      bale_enabled: settings.bale_enabled,
      bale_webhook: settings.bale_webhook,
    });
    setMessage(null);
  };

  const copyWebhook = async (channel: ChannelKey, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(channel);
      window.setTimeout(() => setCopied((c) => (c === channel ? null : c)), 1600);
    } catch {
      /* ignore clipboard failures in restricted contexts */
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="پیکربندی پیام‌رسان‌های بومی"
        description="کانال‌های اعلان خودکار «شاد» و «بله»"
      />

      {message ? (
        <div className="rounded-[var(--radius-control)] border border-[color:var(--color-ok)]/25 bg-[color:var(--color-ok-bg)] px-3 py-2 text-sm text-[color:var(--color-ok-fg)]">
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <MessengerChannelCard
          title="پیام‌رسان شاد"
          subtitle="اعلان‌های درون‌سازمانی وزارت"
          icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}
          enabled={draft.shad_enabled}
          webhook={draft.shad_webhook}
          copied={copied === "shad"}
          onToggle={(enabled) => setDraft((d) => ({ ...d, shad_enabled: enabled }))}
          onWebhookChange={(value) => setDraft((d) => ({ ...d, shad_webhook: value }))}
          onCopy={() => copyWebhook("shad", draft.shad_webhook)}
        />

        <MessengerChannelCard
          title="پیام‌رسان بله"
          subtitle="کانال مکمل اعلان سریع"
          icon={<Radio className="h-4 w-4" strokeWidth={1.75} />}
          enabled={draft.bale_enabled}
          webhook={draft.bale_webhook}
          copied={copied === "bale"}
          onToggle={(enabled) => setDraft((d) => ({ ...d, bale_enabled: enabled }))}
          onWebhookChange={(value) => setDraft((d) => ({ ...d, bale_webhook: value }))}
          onCopy={() => copyWebhook("bale", draft.bale_webhook)}
        />
      </div>

      {dirty ? (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 p-3 shadow-[var(--elevation-card-shadow-hover)] backdrop-blur">
          <div>
            <p className="text-sm font-semibold text-[color:var(--color-foreground)]">
              تغییرات ذخیره‌نشده
            </p>
            <p className="text-xs text-[color:var(--color-muted)]">
              فعال‌سازی یا آدرس webhook تغییر کرده است.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" onClick={reset}>
              انصراف
            </Button>
            <Button type="button" onClick={save}>
              ذخیره پیکربندی پیام‌رسان‌ها
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MessengerChannelCard({
  title,
  subtitle,
  icon,
  enabled,
  webhook,
  copied,
  onToggle,
  onWebhookChange,
  onCopy,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  enabled: boolean;
  webhook: string;
  copied: boolean;
  onToggle: (enabled: boolean) => void;
  onWebhookChange: (value: string) => void;
  onCopy: () => void;
}) {
  return (
    <SurfaceCard
      as="section"
      padded={false}
      className={cn(
        "transition-[opacity,border-color] duration-[var(--motion-hover)]",
        !enabled && "border-dashed",
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-4 py-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)]",
              enabled
                ? "bg-[color:var(--color-brand-soft)] text-[color:var(--color-action)]"
                : "bg-[color:var(--color-background)] text-[color:var(--color-muted)]",
            )}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[color:var(--color-foreground)]">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[color:var(--color-muted)]">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={`فعال‌سازی ${title}`}
          onClick={() => onToggle(!enabled)}
          className={cn(
            "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-[var(--motion-hover)]",
            enabled ? "bg-[color:var(--color-ok)]" : "bg-[color:var(--color-border)]",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 h-6 w-6 rounded-full bg-[color:var(--color-brand-foreground)] shadow transition-[inset-inline,left,right] duration-[var(--motion-hover)]",
              enabled ? "left-0.5" : "right-0.5",
            )}
          />
        </button>
      </header>

      <div
        className={cn(
          "space-y-3 p-4 transition-opacity duration-[var(--motion-hover)]",
          !enabled && "opacity-55",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[color:var(--color-muted)]">وضعیت اعلان</p>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
              enabled
                ? "bg-[color:var(--color-ok-bg)] text-[color:var(--color-ok-fg)]"
                : "bg-[color:var(--color-background)] text-[color:var(--color-muted)]",
            )}
          >
            {enabled ? "فعال" : "خاموش — فیلدها غیرفعال"}
          </span>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[color:var(--color-muted)]">
            Webhook URL
          </label>
          <div className="flex gap-2">
            <Input
              value={webhook}
              onChange={(e) => onWebhookChange(e.target.value)}
              placeholder="https://…/hooks/lims"
              dir="ltr"
              disabled={!enabled}
              className={cn(
                "bg-[color:var(--color-background)] font-mono text-[13px]",
                !enabled && "opacity-80",
              )}
            />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              disabled={!enabled || !webhook.trim()}
              onClick={onCopy}
              aria-label="کپی آدرس webhook"
              title="کپی"
            >
              {copied ? <Check className="h-4 w-4 text-[color:var(--color-ok)]" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          {!enabled ? (
            <p className="text-[11px] leading-5 text-[color:var(--color-muted)]">
              برای ویرایش آدرس، ابتدا سوئیچ فعال‌سازی را روشن کنید. مقدار فعلی تا ذخیره بعدی نگه داشته
              می‌شود.
            </p>
          ) : null}
        </div>
      </div>
    </SurfaceCard>
  );
}
