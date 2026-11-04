import JSZip from 'jszip';
import { toPng } from 'html-to-image';
import {
  confirmCertificatePrint,
  type StudentCertificatePrintData,
} from '../api/studentCertificates';
import { toPersianDigits } from './persianDigits';
import {
  mapPool,
  MAX_GROUP_CERTIFICATES,
  PRINT_DATA_CONCURRENCY,
  sanitizeCertificateFilePart,
} from './groupCertificateDownloadCore';

export {
  mapPool,
  MAX_GROUP_CERTIFICATES,
  PRINT_DATA_CONCURRENCY,
  sanitizeCertificateFilePart,
} from './groupCertificateDownloadCore';

export type GroupCertificateDownloadKind = 'single-pdf' | 'individual-files';

/**
 * دریافت گروهی برای PNG/ZIP — همان مسیر confirm-print (مهر اجباری).
 * بدون seal سرور، خروجی گروهی ساخته نمی‌شود.
 */
export async function fetchIssuedCertificatePrintData(
  certificateIds: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ ok: StudentCertificatePrintData[]; failed: number }> {
  const ids = [...new Set(certificateIds.map((id) => String(id || '').trim()).filter(Boolean))];
  if (ids.length === 0) return { ok: [], failed: 0 };
  if (ids.length > MAX_GROUP_CERTIFICATES) {
    throw new Error(
      `حداکثر ${toPersianDigits(MAX_GROUP_CERTIFICATES)} گواهی در هر دریافت گروهی مجاز است.`,
    );
  }

  let done = 0;
  const rows = await mapPool(ids, PRINT_DATA_CONCURRENCY, async (id) => {
    try {
      const confirmed = await confirmCertificatePrint(id);
      const data = confirmed.printData;
      if (!String(data.integrity?.publicCode || '').trim()) {
        return { ok: false as const, data: null };
      }
      return { ok: true as const, data };
    } catch {
      return { ok: false as const, data: null };
    } finally {
      done += 1;
      onProgress?.(done, ids.length);
    }
  });

  return {
    ok: rows.filter((row) => row.ok).map((row) => row.data as StudentCertificatePrintData),
    failed: rows.filter((row) => !row.ok).length,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function waitCertificateSheetsReady(
  root: HTMLElement,
  expected: number,
  timeoutMs = 20_000,
): Promise<HTMLElement[]> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const sheets = Array.from(root.querySelectorAll<HTMLElement>('.internship-certificate-national-paper'));
    const imgs = Array.from(root.querySelectorAll('img'));
    const imgsReady = imgs.every((img) => img.complete);
    const pending = root.querySelector('[data-qr-state="loading"], [data-photo-state="loading"]');
    if (sheets.length >= expected && imgsReady && !pending && Date.now() - start >= 450) {
      return sheets;
    }
    await sleep(80);
  }
  const sheets = Array.from(root.querySelectorAll<HTMLElement>('.internship-certificate-national-paper'));
  if (!sheets.length) {
    throw new Error('آماده‌سازی برگه‌های گواهی ناموفق بود.');
  }
  return sheets;
}

function uniqueZipName(name: string, used: Set<string>): string {
  let candidate = name;
  let i = 2;
  while (used.has(candidate.toLowerCase())) {
    const dot = name.lastIndexOf('.');
    const stem = dot >= 0 ? name.slice(0, dot) : name;
    const ext = dot >= 0 ? name.slice(dot) : '';
    candidate = `${stem}-${i}${ext}`;
    i += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadCertificateSheetsPngZip(
  sheets: HTMLElement[],
  zipBaseName: string,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  const zip = new JSZip();
  const used = new Set<string>();
  for (let i = 0; i < sheets.length; i += 1) {
    const sheet = sheets[i]!;
    onProgress?.(i + 1, sheets.length);
    const number = sanitizeCertificateFilePart(sheet.getAttribute('data-certificate-number') || '', `cert-${i + 1}`);
    const student = sanitizeCertificateFilePart(sheet.getAttribute('data-student-name') || '', 'student');
    const fileName = uniqueZipName(`${number}_${student}.png`, used);
    const dataUrl = await toPng(sheet, { cacheBust: true, pixelRatio: 1.5, backgroundColor: '#ffffff' });
    const comma = dataUrl.indexOf(',');
    const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
    if (!base64) throw new Error('ساخت تصویر گواهی ناموفق بود.');
    zip.file(fileName, base64, { base64: true });
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${sanitizeCertificateFilePart(zipBaseName, 'certificates')}.zip`);
}
