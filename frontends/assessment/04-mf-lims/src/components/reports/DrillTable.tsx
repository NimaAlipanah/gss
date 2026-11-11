import { StatusBadge } from "@/components/primitives";
import type { InquiryStatus } from "@/types";

const STATUS_SET = new Set<string>([
  "USER_SUBMITTED",
  "DRAFT",
  "PENDING",
  "RETURNED",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "EXPIRED",
]);

export function DrillTable({
  headers,
  rows,
  emptyText = "داده‌ای برای نمایش نیست.",
}: {
  headers: string[];
  rows: string[][];
  emptyText?: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2/90 text-xs text-muted">
              {headers.map((h) => (
                <th key={h} className="px-3.5 py-3 text-right font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3.5 py-10 text-center text-muted" colSpan={headers.length}>
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr
                  key={idx}
                  className="border-t border-border/70 align-top transition hover:bg-surface-2/70"
                >
                  {row.map((cell, cellIdx) => (
                    <td key={`${idx}-${cellIdx}`} className="px-3.5 py-2.5">
                      {shouldRenderStatus(headers[cellIdx], cell) ? (
                        <StatusBadge status={cell as InquiryStatus} showCode={false} />
                      ) : (
                        <span className="leading-6 text-foreground">{cell}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function shouldRenderStatus(header: string | undefined, cell: string) {
  return Boolean(header && (header.includes("وضعیت") || header === "وضعیت") && STATUS_SET.has(cell));
}
