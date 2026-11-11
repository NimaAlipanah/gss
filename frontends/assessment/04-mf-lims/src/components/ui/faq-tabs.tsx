import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

export interface FaqTabCategory {
  id: string;
  label: string;
  items: Array<{ id: string; question: string; answer: ReactNode; meta?: string }>;
}

interface FaqTabsProps {
  categories: FaqTabCategory[];
  className?: string;
  defaultCategoryId?: string;
}

/** تب‌های FAQ متحرک — الگوی 21st.dev FAQ Tabs، RTL */
export function FaqTabs({ categories, className, defaultCategoryId }: FaqTabsProps) {
  const [activeCat, setActiveCat] = useState(defaultCategoryId ?? categories[0]?.id ?? "");
  const [openId, setOpenId] = useState<string | null>(null);
  const active = categories.find((c) => c.id === activeCat) ?? categories[0];

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1 scrollbar-thin">
        {categories.map((cat) => {
          const selected = cat.id === active?.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveCat(cat.id);
                setOpenId(null);
              }}
              className={cn(
                "relative shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition sm:text-sm",
                selected ? "text-white" : "text-muted hover:text-foreground",
              )}
            >
              {selected ? (
                <motion.span
                  layoutId="faq-tab-pill"
                  className="absolute inset-0 rounded-lg bg-brand"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              ) : null}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={active?.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="space-y-2"
        >
          {(active?.items ?? []).map((item) => {
            const open = openId === item.id;
            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm"
              >
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-3 px-4 py-3 text-right"
                  onClick={() => setOpenId(open ? null : item.id)}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">{item.question}</span>
                    {item.meta ? (
                      <span className="mt-1 block text-[11px] text-muted">{item.meta}</span>
                    ) : null}
                  </span>
                  <motion.span
                    animate={{ rotate: open ? 180 : 0 }}
                    className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2"
                  >
                    <ChevronDown className="h-4 w-4 text-muted" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {open ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-border px-4 py-3 text-sm leading-7 text-muted">
                        {item.answer}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
          {(active?.items ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
              موردی در این دسته یافت نشد.
            </p>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
