import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

export interface MultiStepItem {
  id: string;
  title: string;
  description?: string;
  content: ReactNode;
  /** اگر false باشد دکمه بعدی غیرفعال است */
  isValid?: boolean;
}

interface MultiStepFormProps {
  steps: MultiStepItem[];
  currentStep: number;
  onStepChange: (step: number) => void;
  onSubmit: () => void;
  submitLabel?: string;
  className?: string;
  submitting?: boolean;
}

/** فرم چندمرحله‌ای متحرک — الگوی 21st Multi-Step Form */
export function MultiStepForm({
  steps,
  currentStep,
  onStepChange,
  onSubmit,
  submitLabel = "ثبت نهایی",
  className,
  submitting,
}: MultiStepFormProps) {
  const step = steps[currentStep];
  const isLast = currentStep >= steps.length - 1;
  const canNext = step?.isValid !== false;

  return (
    <div className={cn("space-y-5", className)}>
      <ol className="flex flex-wrap items-center gap-2">
        {steps.map((item, index) => {
          const done = index < currentStep;
          const active = index === currentStep;
          return (
            <li key={item.id} className="flex items-center gap-2">
              <button
                type="button"
                disabled={index > currentStep}
                onClick={() => index < currentStep && onStepChange(index)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                  done &&
                    "border-[color:var(--color-ok)]/30 bg-[color:var(--color-ok-bg)] text-[color:var(--color-ok-fg)]",
                  active &&
                    "border-transparent lims-nav-active-pill text-[color:var(--color-brand-foreground)]",
                  !done &&
                    !active &&
                    "border-[color:var(--color-border)] bg-[color:var(--color-background)] text-[color:var(--color-muted)]",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px]",
                    active
                      ? "bg-[color:var(--color-foreground)]/15"
                      : "bg-[color:var(--color-surface-2)]",
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : toPersianDigits(index + 1)}
                </span>
                {item.title}
              </button>
              {index < steps.length - 1 ? (
                <span className="hidden h-px w-6 bg-border sm:block" />
              ) : null}
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait">
        <motion.div
          key={step?.id ?? currentStep}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 shadow-[var(--elevation-card-shadow)] sm:p-5"
        >
          {step?.description ? (
            <p className="mb-4 text-sm leading-7 text-muted">{step.description}</p>
          ) : null}
          {step?.content}
        </motion.div>
      </AnimatePresence>

      <div className="flex flex-wrap justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={currentStep === 0}
          onClick={() => onStepChange(Math.max(0, currentStep - 1))}
        >
          مرحله قبل
        </Button>
        {isLast ? (
          <Button type="button" disabled={!canNext || submitting} onClick={onSubmit}>
            {submitLabel}
          </Button>
        ) : (
          <Button
            type="button"
            disabled={!canNext}
            onClick={() => onStepChange(Math.min(steps.length - 1, currentStep + 1))}
          >
            مرحله بعد
          </Button>
        )}
      </div>
    </div>
  );
}
