import { useState } from "react";
import { ChevronDown, Filter } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface AdvancedDateFilterValue {
  dateFrom: string;
  dateTo: string;
  timeFrom: string;
  timeTo: string;
}

interface AdvancedDateFilterProps {
  value: AdvancedDateFilterValue;
  onChange: (next: AdvancedDateFilterValue) => void;
  className?: string;
}

export function AdvancedDateFilter({ value, onChange, className }: AdvancedDateFilterProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cn(
        "rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]",
        className,
      )}
    >
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-sm text-foreground"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <Filter className="h-4 w-4 text-muted" />
          فیلتر پیشرفته بازه زمانی
        </span>
        <ChevronDown className={cn("h-4 w-4 text-muted transition", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="grid gap-3 border-t border-border bg-[color:var(--color-surface-2)]/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <span className="text-muted">از تاریخ (هجری شمسی)</span>
            <Input
              className="h-9"
              placeholder="۱۴۰۴/۰۵/۰۱"
              value={value.dateFrom}
              onChange={(e) => onChange({ ...value, dateFrom: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted">تا تاریخ</span>
            <Input
              className="h-9"
              placeholder="۱۴۰۴/۰۵/۳۰"
              value={value.dateTo}
              onChange={(e) => onChange({ ...value, dateTo: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted">از ساعت</span>
            <Input
              className="h-9"
              placeholder="۰۸:۰۰"
              value={value.timeFrom}
              onChange={(e) => onChange({ ...value, timeFrom: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted">تا ساعت</span>
            <Input
              className="h-9"
              placeholder="۱۶:۰۰"
              value={value.timeTo}
              onChange={(e) => onChange({ ...value, timeTo: e.target.value })}
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({ dateFrom: "", dateTo: "", timeFrom: "", timeTo: "" })
              }
            >
              پاک‌سازی بازه
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
