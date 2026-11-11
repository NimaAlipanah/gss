import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toPersianDigits } from "@/lib/persian";

interface PaginationProps {
  page: number;
  pageSize?: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageSize = 20, total, onPageChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <p>
        نمایش {toPersianDigits(from)} تا {toPersianDigits(to)} از {toPersianDigits(total)} مورد
      </p>
      <div className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-border bg-[color:var(--color-background)]/60 p-0.5">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-8 border-0 bg-transparent shadow-none hover:bg-[color:var(--color-brand-soft)]"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
          قبلی
        </Button>
        <span className="min-w-[3.25rem] px-2 text-center font-medium tabular-nums text-foreground">
          {toPersianDigits(page)} / {toPersianDigits(pages)}
        </span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-8 border-0 bg-transparent shadow-none hover:bg-[color:var(--color-brand-soft)]"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          بعدی
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function paginate<T>(items: T[], page: number, pageSize = 20): T[] {
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
}
