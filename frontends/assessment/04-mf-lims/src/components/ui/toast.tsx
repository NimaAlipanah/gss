import { create } from "zustand";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "info" | "warning" | "danger";

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  undo?: () => void;
  createdAt: number;
  durationMs: number;
}

interface ToastState {
  items: ToastItem[];
  push: (
    message: string,
    opts?: { undo?: () => void; durationMs?: number; tone?: ToastTone },
  ) => string;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (message, opts) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const durationMs = opts?.durationMs ?? 5000;
    set((s) => ({
      items: [
        ...s.items,
        {
          id,
          message,
          undo: opts?.undo,
          tone: opts?.tone ?? (opts?.undo ? "info" : "success"),
          createdAt: Date.now(),
          durationMs,
        },
      ],
    }));
    window.setTimeout(() => get().dismiss(id), durationMs + 50);
    return id;
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

/** Toast مدرن با Undo و نوار پیشرفت — الگوی Bundui Toast */
export function toast(
  message: string,
  opts?: { undo?: () => void; durationMs?: number; tone?: ToastTone },
): string {
  return useToastStore.getState().push(message, opts);
}

export function ToastHost() {
  const items = useToastStore((s) => s.items);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={() => dismiss(item.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

const TONE_ICON = {
  success: CheckCircle2,
  info: Info,
  warning: TriangleAlert,
  danger: TriangleAlert,
} as const;

const TONE_CLASS = {
  success: "border-[color:var(--color-ok)]/30 bg-[color:var(--color-surface)]",
  info: "border-[color:var(--color-info)]/30 bg-[color:var(--color-surface)]",
  warning: "border-[color:var(--color-warn)]/30 bg-[color:var(--color-surface)]",
  danger: "border-[color:var(--color-danger)]/30 bg-[color:var(--color-surface)]",
} as const;

const TONE_ICON_CLASS = {
  success: "text-status-safe-fg",
  info: "text-status-draft-fg",
  warning: "text-status-warning-fg",
  danger: "text-status-danger-fg",
} as const;

const TONE_BAR = {
  success: "bg-status-safe-fg",
  info: "bg-brand",
  warning: "bg-status-warning-fg",
  danger: "bg-status-danger-fg",
} as const;

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const [pct, setPct] = useState(100);
  const Icon = TONE_ICON[item.tone];

  useEffect(() => {
    const tick = () => {
      const elapsed = Date.now() - item.createdAt;
      setPct(Math.max(0, 100 - (elapsed / item.durationMs) * 100));
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [item.createdAt, item.durationMs]);

  const secondsLeft = Math.max(1, Math.ceil((pct / 100) * (item.durationMs / 1000)));

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className={cn(
        "pointer-events-auto w-full max-w-md overflow-hidden rounded-xl border shadow-xl",
        TONE_CLASS[item.tone],
      )}
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", TONE_ICON_CLASS[item.tone])} />
        <p className="flex-1 text-sm leading-6 text-foreground">{item.message}</p>
        {item.undo ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              item.undo?.();
              onDismiss();
            }}
          >
            انصراف (Undo)
          </Button>
        ) : null}
        <button
          type="button"
          className="rounded-lg p-1 text-muted hover:bg-[color:var(--color-surface-2)]"
          onClick={onDismiss}
          aria-label="بستن"
        >
          <X className="h-4 w-4" />
        </button>
        <span className="text-[10px] tabular-nums text-muted">{toPersianDigits(secondsLeft)}ث</span>
      </div>
      <div className="h-1 bg-[color:var(--color-surface-2)]">
        <div
          className={cn("h-full transition-[width] duration-100", TONE_BAR[item.tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </motion.div>
  );
}
