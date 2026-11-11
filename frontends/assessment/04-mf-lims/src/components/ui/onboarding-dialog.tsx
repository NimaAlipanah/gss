import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

export interface OnboardingStep {
  id: string;
  title: string;
  description: ReactNode;
  media?: ReactNode;
}

interface OnboardingDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  steps?: OnboardingStep[];
  activeStep?: number;
  onStepChange?: (step: number) => void;
  children?: ReactNode;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
  onSecondary?: () => void;
  onClose: () => void;
  tone?: "warning" | "info" | "danger";
  className?: string;
}

const TONE: Record<NonNullable<OnboardingDialogProps["tone"]>, string> = {
  warning: "from-[color:var(--color-warn-bg)] via-surface to-surface",
  info: "from-[color:var(--color-info-bg)] via-surface to-surface",
  danger: "from-[color:var(--color-danger-bg)] via-surface to-surface",
};

/** دیالوگ آنبوردینگ/هشدار چندمرحله‌ای — الگوی OriginUI Onboarding Dialog */
export function OnboardingDialog({
  open,
  title,
  subtitle,
  steps,
  activeStep = 0,
  onStepChange,
  children,
  primaryLabel = "ادامه",
  secondaryLabel = "انصراف",
  onPrimary,
  onSecondary,
  onClose,
  tone = "info",
  className,
}: OnboardingDialogProps) {
  const step = steps?.[activeStep];
  const hasSteps = Boolean(steps?.length);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[95] flex items-end justify-center p-4 sm:items-center">
          <motion.button
            type="button"
            aria-label="بستن"
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className={cn(
              "relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-gradient-to-b shadow-2xl",
              TONE[tone],
              className,
            )}
          >
            <header className="flex items-start justify-between gap-3 px-5 pt-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-foreground">{title}</h2>
                  {subtitle ? (
                    <p className="mt-1 text-xs leading-6 text-muted">{subtitle}</p>
                  ) : null}
                </div>
              </div>
              <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label="بستن">
                <X className="h-4 w-4" />
              </Button>
            </header>

            <div className="px-5 py-4">
              {hasSteps && step ? (
                <div className="space-y-3">
                  {steps && steps.length > 1 ? (
                    <div className="flex gap-1.5">
                      {steps.map((s, i) => (
                        <button
                          key={s.id}
                          type="button"
                          className={cn(
                            "h-1.5 flex-1 rounded-full transition",
                            i <= activeStep ? "bg-brand" : "bg-surface-2",
                          )}
                          onClick={() => onStepChange?.(i)}
                          aria-label={`گام ${toPersianDigits(i + 1)}`}
                        />
                      ))}
                    </div>
                  ) : null}
                  <h3 className="text-sm font-semibold">{step.title}</h3>
                  <div className="text-sm leading-7 text-muted">{step.description}</div>
                  {step.media}
                </div>
              ) : (
                children
              )}
            </div>

            <footer className="flex flex-wrap justify-end gap-2 border-t border-border bg-surface-2/70 px-5 py-3">
              {onSecondary ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    onSecondary();
                  }}
                >
                  {secondaryLabel}
                </Button>
              ) : null}
              {onPrimary ? (
                <Button
                  type="button"
                  onClick={() => {
                    if (hasSteps && steps && activeStep < steps.length - 1) {
                      onStepChange?.(activeStep + 1);
                      return;
                    }
                    onPrimary();
                  }}
                >
                  {hasSteps && steps && activeStep < steps.length - 1 ? "گام بعد" : primaryLabel}
                </Button>
              ) : null}
            </footer>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
