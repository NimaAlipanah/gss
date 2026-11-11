import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";

import { toPersianDigits } from "@/lib/persian";

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** خروجی CSV با BOM برای فارسی — همان ردیف‌های downloadXlsx */
export function downloadCsv(
  filename: string,
  rows: Record<string, string | number>[],
): string {
  let body: string;
  if (rows.length === 0) {
    body = "موردی برای خروجی وجود ندارد";
  } else {
    const headers = Object.keys(rows[0]);
    const lines = [
      headers.map((h) => csvEscape(h)).join(","),
      ...rows.map((row) =>
        headers
          .map((h) => csvEscape(toPersianDigits(String(row[h] ?? ""))))
          .join(","),
      ),
    ];
    body = lines.join("\r\n");
  }
  const csv = `\uFEFF${body}`;
  if (
    typeof document !== "undefined" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  ) {
    triggerBlobDownload(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      filename.endsWith(".csv") ? filename : `${filename}.csv`,
    );
  }
  return csv;
}

/** خروجی اکسل واقعی (.xlsx) */
export async function downloadXlsx(
  filename: string,
  rows: Record<string, string | number>[],
  sheetName = "گزارش",
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "سامانه استعلامات حقوقی";
  const sheet = wb.addWorksheet(sheetName);
  if (rows.length === 0) {
    sheet.addRow(["موردی برای خروجی وجود ندارد"]);
  } else {
    const headers = Object.keys(rows[0]);
    sheet.addRow(headers);
    rows.forEach((row) => {
      sheet.addRow(headers.map((h) => toPersianDigits(String(row[h] ?? ""))));
    });
    sheet.getRow(1).font = { bold: true };
    headers.forEach((_, i) => {
      sheet.getColumn(i + 1).width = 18;
    });
  }
  const buffer = await wb.xlsx.writeBuffer();
  triggerBlobDownload(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`,
  );
}

/** خروجی PDF متن‌محور با ارقام فارسی */
export function downloadPdfReport(
  filename: string,
  title: string,
  rows: Record<string, string | number>[],
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const margin = 40;
  let y = margin;
  doc.setFontSize(14);
  doc.text(title, margin, y);
  y += 24;
  doc.setFontSize(10);

  if (rows.length === 0) {
    doc.text("No rows", margin, y);
  } else {
    const headers = Object.keys(rows[0]);
    rows.slice(0, 40).forEach((row, idx) => {
      const line = `${idx + 1}. ${headers
        .map((h) => `${h}: ${toPersianDigits(String(row[h] ?? ""))}`)
        .join(" | ")}`;
      const wrapped = doc.splitTextToSize(line, 515);
      if (y + wrapped.length * 12 > 780) {
        doc.addPage();
        y = margin;
      }
      doc.text(wrapped, margin, y);
      y += wrapped.length * 12 + 6;
    });
    if (rows.length > 40) {
      doc.text(`... and ${rows.length - 40} more rows`, margin, y);
    }
  }

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}
