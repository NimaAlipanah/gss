import type { ReactNode } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function Modal({ open, title, description, onClose, children, footer, className }: ModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="بستن"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative z-10 w-full max-w-lg overflow-hidden rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[var(--elevation-card-shadow-hover)]",
          className,
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
          <div>
            <h2 className="text-base font-semibold text-[color:var(--color-foreground)]">{title}</h2>
            {description ? (
              <p className="mt-1 text-xs leading-5 text-[color:var(--color-muted)]">{description}</p>
            ) : null}
          </div>
          <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label="بستن پنجره">
            <X className="h-4 w-4" />
          </Button>
        </header>
        <div className="max-h-[70vh] overflow-y-auto p-4 scrollbar-thin">{children}</div>
        {footer ? (
          <footer className="border-t border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-4 py-3">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
