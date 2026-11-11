import { useMemo, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowDownAZ, ArrowUpAZ, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Pagination, paginate } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

export interface LogColumn<T> {
  id: string;
  header: string;
  sortable?: boolean;
  className?: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  filterValue?: (row: T) => string;
}

interface InteractiveLogsTableProps<T extends { id: string }> {
  rows: T[];
  columns: LogColumn<T>[];
  pageSize?: number;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  toolbar?: ReactNode;
}

/** جدول لاگ تعاملی با جستجو، سورت و هدر چسبان — الگوی Interactive Logs Table */
export function InteractiveLogsTable<T extends { id: string }>({
  rows,
  columns,
  pageSize = 20,
  searchPlaceholder = "جستجو در ردیف‌ها...",
  emptyText = "موردی یافت نشد.",
  className,
  toolbar,
}: InteractiveLogsTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sortId, setSortId] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim();
    let next = rows;
    if (q) {
      next = rows.filter((row) =>
        columns.some((col) => {
          const raw = col.filterValue?.(row) ?? String(col.cell(row) ?? "");
          return raw.includes(q);
        }),
      );
    }
    if (sortId) {
      const col = columns.find((c) => c.id === sortId);
      if (col?.sortValue) {
        next = [...next].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          if (av < bv) return sortDir === "asc" ? -1 : 1;
          if (av > bv) return sortDir === "asc" ? 1 : -1;
          return 0;
        });
      }
    }
    return next;
  }, [rows, columns, query, sortId, sortDir]);

  const pageRows = paginate(filtered, page, pageSize);

  const toggleSort = (col: LogColumn<T>) => {
    if (!col.sortable) return;
    if (sortId !== col.id) {
      setSortId(col.id);
      setSortDir("asc");
      return;
    }
    setSortDir((d) => (d === "asc" ? "desc" : "asc"));
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input
            className="h-9 bg-[color:var(--color-background)] pr-8"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
          />
        </div>
        {toolbar}
      </div>

      <div className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[var(--elevation-card-shadow)]">
        <div className="max-h-[32rem] overflow-auto scrollbar-thin">
          <table className="min-w-full text-sm text-[color:var(--color-foreground)]">
            <thead className="sticky top-0 z-10 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-xs text-[color:var(--color-muted)] backdrop-blur-sm">
              <tr>
                {columns.map((col) => (
                  <th key={col.id} className={cn("px-3 py-3 text-right font-medium", col.className)}>
                    {col.sortable ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-[color:var(--color-foreground)]"
                        onClick={() => toggleSort(col)}
                      >
                        {col.header}
                        {sortId === col.id ? (
                          sortDir === "asc" ? (
                            <ArrowUpAZ className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownAZ className="h-3.5 w-3.5" />
                          )
                        ) : null}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, index) => (
                <motion.tr
                  key={row.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.02, 0.2) }}
                  className="border-t border-[color:var(--color-border)] align-top transition hover:bg-[color:var(--color-surface-2)]/80"
                >
                  {columns.map((col) => (
                    <td key={col.id} className={cn("px-3 py-3", col.className)}>
                      {col.cell(row)}
                    </td>
                  ))}
                </motion.tr>
              ))}
            </tbody>
          </table>
          {pageRows.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-[color:var(--color-muted)]">{emptyText}</p>
          ) : null}
        </div>
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={filtered.length}
        onPageChange={setPage}
      />
    </div>
  );
}
