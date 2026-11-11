import type { ReactNode } from "react";
import { Filter, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EMPTY_REPORT_FILTERS, type ReportFilters } from "@/lib/analytics";
import type { InquiryStatus, LegalCategory } from "@/types";
import { STATUS_META } from "@/types";

interface ReportFiltersBarProps {
  value: ReportFilters;
  onChange: (next: ReportFilters) => void;
  provinces: string[];
  categories: LegalCategory[];
}

export function ReportFiltersBar({ value, onChange, provinces, categories }: ReportFiltersBarProps) {
  return (
    <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Filter className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">فیلترهای پایه</p>
            <p className="text-[11px] text-muted">اعمال هم‌زمان روی همه گزارش‌ها</p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-8 rounded-lg"
          onClick={() => onChange(EMPTY_REPORT_FILTERS)}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          بازنشانی
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Field label="سال شمسی">
          <Input
            value={value.year}
            onChange={(e) => onChange({ ...value, year: e.target.value })}
            placeholder="۱۴۰۴"
          />
        </Field>
        <Field label="استان">
          <select
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
            value={value.province}
            onChange={(e) => onChange({ ...value, province: e.target.value })}
          >
            <option value="all">همه استان‌ها</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
        <Field label="دسته‌بندی">
          <select
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
            value={value.categoryId}
            onChange={(e) => onChange({ ...value, categoryId: e.target.value })}
          >
            <option value="all">همه</option>
            {categories
              .filter((c) => !c.parent_id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
          </select>
        </Field>
        <Field label="وضعیت">
          <select
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
            value={value.status}
            onChange={(e) =>
              onChange({ ...value, status: e.target.value as InquiryStatus | "all" })
            }
          >
            <option value="all">همه وضعیت‌ها</option>
            {(Object.keys(STATUS_META) as InquiryStatus[]).map((status) => (
              <option key={status} value={status}>
                {STATUS_META[status].label} ({STATUS_META[status].code})
              </option>
            ))}
          </select>
        </Field>
        <Field label="از تاریخ">
          <Input
            value={value.dateFrom}
            onChange={(e) => onChange({ ...value, dateFrom: e.target.value })}
            placeholder="۱۴۰۴/۰۱/۰۱"
          />
        </Field>
        <Field label="تا تاریخ">
          <Input
            value={value.dateTo}
            onChange={(e) => onChange({ ...value, dateTo: e.target.value })}
            placeholder="۱۴۰۴/۱۲/۲۹"
          />
        </Field>
        <Field label="کد رهگیری">
          <Input
            value={value.trackingCode}
            onChange={(e) => onChange({ ...value, trackingCode: e.target.value })}
            placeholder="جستجوی کد"
          />
        </Field>
        <Field label="بایگانی">
          <select
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
            value={value.archived}
            onChange={(e) =>
              onChange({
                ...value,
                archived: e.target.value as ReportFilters["archived"],
              })
            }
          >
            <option value="all">همه</option>
            <option value="active">فعال / عملیاتی</option>
            <option value="archived">بایگانی‌شده</option>
          </select>
        </Field>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-1.5 text-xs">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
}
