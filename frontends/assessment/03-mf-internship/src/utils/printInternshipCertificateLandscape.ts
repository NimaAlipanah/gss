import certificatePrintCss from '../styles/internshipCertificatePrint.css?inline';
import vazirmatn400 from '@fontsource/vazirmatn/400.css?inline';
import vazirmatn500 from '@fontsource/vazirmatn/500.css?inline';
import vazirmatn600 from '@fontsource/vazirmatn/600.css?inline';
import vazirmatn700 from '@fontsource/vazirmatn/700.css?inline';

/** Print-only overrides — fill entire A4 landscape sheet (hidden iframe document). */
const CERTIFICATE_FRAME_PRINT_CSS = `
@page {
  size: A4 landscape;
  margin: 0;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  height: 100% !important;
  overflow: hidden !important;
  background: #fff !important;
}

#internship-certificate-print-sheet,
.internship-certificate-national-paper {
  position: fixed !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  min-width: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  box-shadow: none !important;
  aspect-ratio: auto !important;
  overflow: hidden !important;
  page-break-inside: avoid !important;
  break-inside: avoid !important;
}

.internship-certificate-national-paper img,
.internship-certificate-national-paper {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}

.internship-certificate-national-paper .icn-template-layer,
.internship-certificate-national-paper .icn-content-layer {
  position: absolute !important;
  inset: 0 !important;
}

.internship-certificate-national-paper .icn-template-layer .icn-template-img {
  width: 100% !important;
  height: 100% !important;
  object-fit: fill !important;
  display: block !important;
}

.internship-certificate-national-paper .icn-integrity-code,
.no-print {
  display: none !important;
}

.internship-certificate-national-paper.has-integrity-seal .icn-integrity-watermark {
  display: block !important;
  position: absolute;
  inset: 8% 0 6%;
  z-index: 8;
  overflow: hidden;
  pointer-events: none;
}

.internship-certificate-national-paper .icn-integrity-watermark span {
  position: absolute;
  left: 50%;
  display: block;
  transform: translateX(-50%) rotate(-24deg);
  font-size: 16pt;
  font-weight: 800;
  letter-spacing: 0.18em;
  color: rgba(23, 52, 95, 0.14);
  white-space: nowrap;
  mix-blend-mode: multiply;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.internship-certificate-national-paper .icn-integrity-watermark span:nth-child(1) { top: 12%; }
.internship-certificate-national-paper .icn-integrity-watermark span:nth-child(2) { top: 46%; }
.internship-certificate-national-paper .icn-integrity-watermark span:nth-child(3) { top: 80%; }

@media print {
  @page {
    size: A4 landscape;
    margin: 0;
  }

  html, body {
    width: 100% !important;
    height: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
  }

  #internship-certificate-print-sheet,
  .internship-certificate-national-paper {
    position: fixed !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    transform: none !important;
  }
}
`;

/** چند گواهی در یک گفتگوی چاپ — هر شیت یک صفحه A4 افقی */
const CERTIFICATE_FRAME_PRINT_CSS_MULTI = `
@page {
  size: A4 landscape;
  margin: 0;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 297mm !important;
  height: auto !important;
  overflow: visible !important;
  background: #fff !important;
}

.internship-certificate-national-paper {
  position: relative !important;
  display: block !important;
  inset: auto !important;
  width: 297mm !important;
  height: 210mm !important;
  max-width: none !important;
  min-width: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  box-shadow: none !important;
  aspect-ratio: auto !important;
  overflow: hidden !important;
  page-break-after: always !important;
  break-after: page !important;
  page-break-inside: avoid !important;
  break-inside: avoid !important;
}

.internship-certificate-national-paper:last-child {
  page-break-after: auto !important;
  break-after: auto !important;
}

.internship-certificate-national-paper img,
.internship-certificate-national-paper {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}

.internship-certificate-national-paper .icn-template-layer,
.internship-certificate-national-paper .icn-content-layer {
  position: absolute !important;
  inset: 0 !important;
}

.internship-certificate-national-paper .icn-template-layer .icn-template-img {
  width: 100% !important;
  height: 100% !important;
  object-fit: fill !important;
  display: block !important;
}

.internship-certificate-national-paper .icn-integrity-code,
.no-print {
  display: none !important;
}

.internship-certificate-national-paper.has-integrity-seal .icn-integrity-watermark {
  display: block !important;
  position: absolute;
  inset: 8% 0 6%;
  z-index: 8;
  overflow: hidden;
  pointer-events: none;
}

.internship-certificate-national-paper .icn-integrity-watermark span {
  position: absolute;
  left: 50%;
  display: block;
  transform: translateX(-50%) rotate(-24deg);
  font-size: 16pt;
  font-weight: 800;
  letter-spacing: 0.18em;
  color: rgba(23, 52, 95, 0.14);
  white-space: nowrap;
  mix-blend-mode: multiply;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.internship-certificate-national-paper .icn-integrity-watermark span:nth-child(1) { top: 12%; }
.internship-certificate-national-paper .icn-integrity-watermark span:nth-child(2) { top: 46%; }
.internship-certificate-national-paper .icn-integrity-watermark span:nth-child(3) { top: 80%; }

@media print {
  @page {
    size: A4 landscape;
    margin: 0;
  }

  html, body {
    width: 297mm !important;
    height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
  }

  .internship-certificate-national-paper {
    position: relative !important;
    inset: auto !important;
    width: 297mm !important;
    height: 210mm !important;
    max-width: none !important;
    margin: 0 !important;
    transform: none !important;
  }
}
`;

function buildPrintDocumentHtml(sheetHtml: string, multiPage: boolean): string {
  const frameCss = multiPage ? CERTIFICATE_FRAME_PRINT_CSS_MULTI : CERTIFICATE_FRAME_PRINT_CSS;
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>گواهی کارورزی</title>
  <style>${vazirmatn400}\n${vazirmatn500}\n${vazirmatn600}\n${vazirmatn700}\n${certificatePrintCss}\n${frameCss}</style>
</head>
<body>${sheetHtml}</body>
</html>`;
}

function absolutizeImageSrc(src: string): string {
  const trimmed = String(src || '').trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return new URL(trimmed, window.location.href).href;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('image data-url failed'));
    reader.readAsDataURL(blob);
  });
}

async function toEmbeddedImageSrc(src: string): Promise<string> {
  const trimmed = String(src || '').trim();
  if (!trimmed) return trimmed;
  if (trimmed.startsWith('data:')) return trimmed;

  const abs = absolutizeImageSrc(trimmed);
  try {
    const res = await fetch(abs, { credentials: 'include' });
    if (!res.ok) return abs;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return abs;
    return await blobToDataUrl(blob);
  } catch {
    return abs;
  }
}

function waitForImages(doc: Document): Promise<void> {
  const imgs = Array.from(doc.querySelectorAll('img'));
  if (imgs.length === 0) return Promise.resolve();
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        }),
    ),
  ).then(() => undefined);
}

const SHEET_READY_TIMEOUT_MS = 12_000;
const SHEET_PENDING_SELECTOR = '[data-qr-state="loading"], [data-photo-state="loading"]';

/** QR (async) و عکس هنرجو بعد از remount برگه هنوز در DOM نیستند؛ clone زودهنگام بدون آن‌ها چاپ می‌شود. */
export async function waitForCertificateSheetReady(
  root: HTMLElement,
  timeoutMs = SHEET_READY_TIMEOUT_MS,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const pending = root.querySelector(SHEET_PENDING_SELECTOR);
    const imgsReady = Array.from(root.querySelectorAll('img')).every((img) => img.complete);
    if (!pending && imgsReady) return;
    await new Promise<void>((resolve) => window.setTimeout(resolve, 80));
  }
}

async function prepareSheetClone(sheet: HTMLElement): Promise<string> {
  await waitForCertificateSheetReady(sheet);
  const clone = sheet.cloneNode(true) as HTMLElement;
  const imgEls = Array.from(clone.querySelectorAll('img'));
  await Promise.all(
    imgEls.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src) return;
      img.setAttribute('src', await toEmbeddedImageSrc(src));
    }),
  );
  return clone.outerHTML;
}

const CERTIFICATE_FONT_WEIGHTS = [400, 500, 600, 700] as const;
const FONT_WAIT_TIMEOUT_MS = 8_000;

/** فونت‌ها در iframe از نو دانلود می‌شوند؛ بدون انتظار، چاپ اول با fallback (Tahoma) انجام می‌شود. */
function waitForFonts(doc: Document): Promise<void> {
  const fonts = doc.fonts;
  if (!fonts) return Promise.resolve();
  const loads = CERTIFICATE_FONT_WEIGHTS.map((w) =>
    fonts.load(`${w} 12pt "Vazirmatn"`, 'گواهی کارورزی 0123456789').catch(() => []),
  );
  const ready = Promise.all(loads)
    .then(() => fonts.ready)
    .then(() => undefined);
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, FONT_WAIT_TIMEOUT_MS));
  return Promise.race([ready, timeout]);
}

function printFromDocument(doc: Document, win: Window, onDone: () => void): void {
  void Promise.all([waitForImages(doc), waitForFonts(doc)]).then(() => {
    const cleanup = () => {
      win.removeEventListener('afterprint', cleanup);
      onDone();
    };
    win.addEventListener('afterprint', cleanup, { once: true });
    window.setTimeout(onDone, 120_000);
    win.focus();
    win.print();
  });
}

function printViaHiddenIframe(sheetHtml: string, multiPage: boolean): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('title', 'certificate-print');
  iframe.style.cssText =
    'position:fixed;top:0;left:0;width:100vw;height:100vh;border:0;opacity:0;pointer-events:none;z-index:-1;';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  if (!win || !doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(buildPrintDocumentHtml(sheetHtml, multiPage));
  doc.close();

  printFromDocument(doc, win, () => {
    window.setTimeout(() => iframe.remove(), 800);
  });
}

/** چاپ یک یا چند گواهی در iframe مخفی */
export async function printInternshipCertificateSheetsLandscape(sheets: HTMLElement[]): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const unique = sheets.filter(Boolean);
  if (unique.length === 0) return;

  const parts: string[] = [];
  for (const sheet of unique) {
    parts.push(await prepareSheetClone(sheet));
  }
  printViaHiddenIframe(parts.join('\n'), unique.length > 1);
}

/** Print certificate in a hidden iframe (no extra browser tab). */
export async function printInternshipCertificateLandscape(sheet: HTMLElement): Promise<void> {
  await printInternshipCertificateSheetsLandscape([sheet]);
}
