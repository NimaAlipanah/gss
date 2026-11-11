import { useState } from "react";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { downloadCsv, downloadPdfReport, downloadXlsx } from "@/lib/export-files";
import { cn } from "@/lib/utils";

interface ExportToolbarProps {
  reportCode: string;
  rows: Record<string, string | number>[];
  className?: string;
}

export function ExportToolbar({ reportCode, rows, className }: ExportToolbarProps) {
  const [busy, setBusy] = useState<"xlsx" | "csv" | "pdf" | null>(null);

  const exportExcel = async () => {
    setBusy("xlsx");
    try {
      await downloadXlsx(`${reportCode}.xlsx`, rows, reportCode);
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = () => {
    setBusy("csv");
    try {
      downloadCsv(`${reportCode}.csv`, rows);
    } finally {
      setBusy(null);
    }
  };

  const exportPdf = () => {
    setBusy("pdf");
    try {
      downloadPdfReport(`${reportCode}.pdf`, `گزارش ${reportCode}`, rows);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-0 overflow-hidden rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]",
        className,
      )}
      role="group"
      aria-label="خروجی گزارش"
    >
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-9 rounded-none border-l border-[color:var(--color-border)] px-3 text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]"
        disabled={busy !== null}
        onClick={() => void exportExcel()}
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-[color:var(--color-ok)]" />
        {busy === "xlsx" ? "در حال آماده‌سازی..." : "Excel"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-9 rounded-none border-l border-[color:var(--color-border)] px-3 text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]"
        disabled={busy !== null}
        onClick={exportCsv}
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-[color:var(--color-info)]" />
        {busy === "csv" ? "در حال آماده‌سازی..." : "CSV"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-9 rounded-none border-l border-[color:var(--color-border)] px-3 text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]"
        disabled={busy !== null}
        onClick={exportPdf}
      >
        <FileText className="h-3.5 w-3.5 text-[color:var(--color-danger)]" />
        {busy === "pdf" ? "در حال آماده‌سازی..." : "PDF"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-9 rounded-none px-3 text-[color:var(--color-foreground)] hover:bg-[color:var(--color-brand-soft)]"
        onClick={() => window.print()}
      >
        <Printer className="h-3.5 w-3.5" />
        چاپ
      </Button>
    </div>
  );
}
