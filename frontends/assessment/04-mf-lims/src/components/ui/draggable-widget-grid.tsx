import { useEffect, useState, type ReactNode } from "react";
import { Reorder, motion } from "motion/react";
import { GripVertical } from "lucide-react";

import { cn } from "@/lib/utils";

export interface WidgetDefinition {
  id: string;
  title: string;
  span?: "full" | "half";
  content: ReactNode;
}

interface DraggableWidgetGridProps {
  widgets: WidgetDefinition[];
  storageKey?: string;
  className?: string;
}

/** شبکه ویجت قابل‌جابجایی با ذخیره ترتیب — الگوی Draggable Widget Grid */
export function DraggableWidgetGrid({
  widgets,
  storageKey,
  className,
}: DraggableWidgetGridProps) {
  const [order, setOrder] = useState<string[]>(() => {
    if (storageKey) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as string[];
          const ids = new Set(widgets.map((w) => w.id));
          if (parsed.every((id) => ids.has(id)) && parsed.length === widgets.length) {
            return parsed;
          }
        }
      } catch {
        /* ignore */
      }
    }
    return widgets.map((w) => w.id);
  });

  useEffect(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(order));
    } catch {
      /* ignore */
    }
  }, [order, storageKey]);

  const byId = new Map(widgets.map((w) => [w.id, w]));

  return (
    <Reorder.Group
      axis="y"
      values={order}
      onReorder={setOrder}
      className={cn("grid gap-4 xl:grid-cols-2", className)}
      as="div"
    >
      {order.map((id) => {
        const widget = byId.get(id);
        if (!widget) return null;
        return (
          <Reorder.Item
            key={id}
            value={id}
            as="div"
            className={cn(
              "lims-surface",
              widget.span === "full" && "xl:col-span-2",
            )}
            whileDrag={{ scale: 1.01, boxShadow: "0 12px 40px rgba(29,79,145,0.12)" }}
          >
            <div className="flex items-center justify-between border-b border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-3 py-2">
              <p className="text-sm font-semibold text-[color:var(--color-foreground)]">{widget.title}</p>
              <motion.button
                type="button"
                className="inline-flex h-8 w-8 cursor-grab items-center justify-center rounded-lg text-[color:var(--color-muted)] hover:bg-[color:var(--color-brand-soft)] active:cursor-grabbing"
                aria-label="جابجایی ویجت"
                whileTap={{ scale: 0.95 }}
              >
                <GripVertical className="h-4 w-4" />
              </motion.button>
            </div>
            <div className="bg-[color:var(--color-background)]/25 p-3 sm:p-4">{widget.content}</div>
          </Reorder.Item>
        );
      })}
    </Reorder.Group>
  );
}
