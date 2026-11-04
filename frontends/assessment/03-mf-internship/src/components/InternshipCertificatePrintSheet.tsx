import { useEffect, useMemo, useRef, useState } from 'react';
import type { StudentCertificatePrintData } from '../api/studentCertificates';
import { internshipApiFetch } from '../api/internshipApiFetch';
import { toPersianDigits } from '../utils/persianDigits';
import {
  buildNationalCertificateFields,
  type NationalCertificateFields,
} from '../utils/internshipCertificateNationalFields';
/** قالب خام رسمی — تزئینات، emblem، عنوان و پاورقی در PNG */
export const CERTIFICATE_BLANK_BG_SRC = `${import.meta.env.BASE_URL}branding/internship-certificate-blank-template.png`;

/** @deprecated use CERTIFICATE_BLANK_BG_SRC */
export const CERTIFICATE_NATIONAL_BG_SRC = CERTIFICATE_BLANK_BG_SRC;

function CertField({
  value,
  emptyWidth = '5.5em',
  hideIfEmpty = false,
}: {
  value: string;
  emptyWidth?: string;
  hideIfEmpty?: boolean;
}) {
  const text = String(value ?? '').trim();
  if (text && text !== '—' && text !== '-') {
    return <span className="icn-field icn-field--filled">{text}</span>;
  }
  if (hideIfEmpty) return null;
  return (
    <span className="icn-field icn-field--empty" style={{ minWidth: emptyWidth }} aria-hidden>
      {'\u00a0'}
    </span>
  );
}

function formatCertificateMetaDate(parts: NationalCertificateFields['dateParts']): string {
  const y = String(parts.y ?? '').trim();
  const m = String(parts.m ?? '').trim();
  const d = String(parts.d ?? '').trim();
  if (!y && !m && !d) return '';
  return [y, m, d].filter(Boolean).join('/');
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('portrait data-url failed'));
    reader.readAsDataURL(blob);
  });
}

function resolvePortraitFetchPath(photoUrl?: string | null, photoProxyPath?: string | null): string | null {
  const proxyPath = String(photoProxyPath ?? '').trim();
  if (proxyPath) return proxyPath.startsWith('/') ? proxyPath : `/${proxyPath}`;
  const raw = String(photoUrl ?? '').trim();
  if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) return null;
  if (raw.includes('/core-api/v1/idm-panel/file-get/')) return null;
  const marker = '/student-portraits/sida';
  const idx = raw.indexOf(marker);
  if (idx >= 0) return raw.slice(idx);
  return null;
}

function isSidaStudentImageUrl(raw: string): boolean {
  return /\/ImageStudent\/no\/no\//i.test(raw);
}

function resolvePortraitDirectSrc(photoUrl?: string | null, portraitUrl?: string | null): string {
  const candidates = [portraitUrl, photoUrl];
  for (const candidate of candidates) {
    const raw = String(candidate ?? '').trim();
    if (!raw) continue;
    if (raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
    if (isSidaStudentImageUrl(raw)) return raw;
    if (raw.includes('/core-api/v1/idm-panel/file-get/')) return raw;
    if (/^https?:\/\//i.test(raw) && raw.includes('/file-get/')) {
      const marker = '/core-api/v1/idm-panel/file-get/';
      const idx = raw.indexOf(marker);
      if (idx >= 0) return raw.slice(idx);
    }
    // پروکسی سیدا — فقط از internshipApiFetch، نه مستقیم در img
    if (raw.includes('/student-portraits/sida') || raw.includes('/api/v1/internship/student-portraits/')) {
      continue;
    }
  }
  return '';
}

function CertificateStudentPhoto({
  photoUrl,
  photoProxyPath,
  portraitUrl,
}: {
  photoUrl?: string | null;
  photoProxyPath?: string | null;
  portraitUrl?: string | null;
}) {
  const [displaySrc, setDisplaySrc] = useState('');
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const directSrc = resolvePortraitDirectSrc(photoUrl, portraitUrl);
  const fetchPath = resolvePortraitFetchPath(photoUrl, photoProxyPath);

  useEffect(() => {
    setBroken(false);
    setLoaded(false);
    setDisplaySrc('');
    if (directSrc) {
      setDisplaySrc(directSrc);
      return undefined;
    }
    if (!fetchPath) {
      return undefined;
    }

    let alive = true;
    void (async () => {
      try {
        const res = await internshipApiFetch(fetchPath);
        if (!res.ok) throw new Error('portrait fetch failed');
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) throw new Error('not an image');
        // placeholder خیلی کوچک سیدا → تمپلت خالی گواهی
        if (blob.size > 0 && blob.size < 2500) throw new Error('placeholder photo');
        const dataUrl = await blobToDataUrl(blob);
        if (alive) setDisplaySrc(dataUrl);
      } catch {
        if (alive) {
          setDisplaySrc('');
          setBroken(true);
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [directSrc, fetchPath]);

  const showImage = Boolean(displaySrc && !broken);
  // چاپ (clone در iframe) تا پایان بارگذاری عکس صبر می‌کند — printInternshipCertificateLandscape
  const photoState = broken
    ? 'none'
    : displaySrc
      ? loaded
        ? 'ready'
        : 'loading'
      : directSrc || fetchPath
        ? 'loading'
        : 'none';

  return (
    <div className="icn-photo-box" data-photo-state={photoState}>
      {showImage ? (
        <img
          src={displaySrc}
          alt=""
          {...(isSidaStudentImageUrl(displaySrc)
            ? {}
            : { referrerPolicy: 'no-referrer' as const })}
          onLoad={() => setLoaded(true)}
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="icn-photo-placeholder">محل الصاق عکس هنرجو</span>
      )}
    </div>
  );
}

function CertificateOrgBlock({ f }: { f: NationalCertificateFields }) {
  return (
    <div className="icn-org-block" dir="rtl">
      <p className="icn-org-line">وزارت آموزش و پرورش</p>
      <p className="icn-org-line">
        اداره کل آموزش و پرورش استان <CertField value={f.province} emptyWidth="6em" hideIfEmpty />
      </p>
      <p className="icn-org-line">
        اداره آموزش و پرورش <CertField value={f.region} emptyWidth="9em" hideIfEmpty />
      </p>
    </div>
  );
}

function fitCertificateBodyLineHeight(bodyEl: HTMLElement, textEl: HTMLElement): void {
  const maxHeight = bodyEl.clientHeight;
  if (maxHeight <= 0) return;

  const minLh = 1.45;
  const maxLh = 2.2;
  let lo = minLh;
  let hi = maxLh;
  let best = minLh;

  for (let i = 0; i < 14; i += 1) {
    const mid = (lo + hi) / 2;
    textEl.style.lineHeight = String(mid);
    if (textEl.scrollHeight <= maxHeight) {
      best = mid;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  textEl.style.lineHeight = String(best);
  if (textEl.scrollHeight > maxHeight) {
    let lh = best;
    while (lh > 1.35 && textEl.scrollHeight > maxHeight) {
      lh -= 0.05;
      textEl.style.lineHeight = String(lh);
    }
  }
}

function CertificateBody({ f }: { f: NationalCertificateFields }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const body = bodyRef.current;
    const text = textRef.current;
    if (!body || !text) return undefined;

    const runFit = () => {
      window.requestAnimationFrame(() => fitCertificateBodyLineHeight(body, text));
    };

    runFit();
    const observer = new ResizeObserver(runFit);
    observer.observe(body);
    if (body.parentElement) observer.observe(body.parentElement);

    return () => observer.disconnect();
  }, [f]);

  return (
    <div className="icn-body" ref={bodyRef} dir="rtl">
      <p className="icn-body-text" ref={textRef}>
        <span className="icn-body-intro">نظر به اینکه</span> آقای / خانم{' '}
        <CertField value={f.studentName} emptyWidth="7em" /> فرزند{' '}
        <CertField value={f.fatherName} emptyWidth="5em" /> شماره شناسنامه{' '}
        <CertField value={f.nationalId} emptyWidth="6em" /> صادره از{' '}
        <CertField value={f.idIssuePlace} emptyWidth="5em" /> متولد{' '}
        <CertField value={f.birthDate} emptyWidth="3.5em" /> هنرجوی سال{' '}
        <CertField value={f.gradeYear} emptyWidth="4em" /> رشته{' '}
        <CertField value={f.major} emptyWidth="7em" /> شاخه{' '}
        <CertField value={f.majorBranch} emptyWidth="5em" /> هنرستان{' '}
        <CertField value={f.school} emptyWidth="7em" /> منطقه / ناحیه / شهرستان{' '}
        <CertField value={f.regionName} emptyWidth="8em" /> دوره کارآموزی خود را در رشته مربوط از
        تاریخ <CertField value={f.internshipStartDate} emptyWidth="5em" /> بمدت{' '}
        <CertField value={f.courseHours} emptyWidth="3em" /> ساعت در محل{' '}
        <CertField value={f.internshipLocation} emptyWidth="7em" /> با نمره (به عدد{' '}
        <CertField value={f.scoreNum} emptyWidth="3em" />) به حروف (
        <CertField value={f.scoreWords} emptyWidth="8em" />) گذرانده است، این گواهینامه به او اعطا می‌شود.
      </p>
    </div>
  );
}

function CertificateSignatures({ managerName }: { managerName: string }) {
  return (
    <div className="icn-signatures" dir="rtl">
      <div className="icn-signature-col">
        <p className="icn-signature-title">مدیر موسسه</p>
        <p className="icn-signature-caption">مهر و امضاء</p>
      </div>
      <div className="icn-signature-col">
        <p className="icn-signature-title">رئیس هنرستان</p>
        <p className="icn-signature-name-line">
          <CertField value={managerName} emptyWidth="7em" hideIfEmpty />
        </p>
        <p className="icn-signature-caption">مهر و امضاء</p>
      </div>
      <div className="icn-signature-col">
        <p className="icn-signature-title">رئیس آموزش و پرورش منطقه / ناحیه / شهرستان</p>
        <p className="icn-signature-caption">مهر و امضاء</p>
      </div>
    </div>
  );
}

function CertificateMetaBlock({ f, certNumber }: { f: NationalCertificateFields; certNumber: string }) {
  return (
    <div className="icn-meta-block" dir="rtl">
      <p className="icn-meta-row icn-meta-row--number">
        <span className="icn-meta-label">شماره:</span>
        <CertField value={certNumber} emptyWidth="10em" />
      </p>
      <p className="icn-meta-row icn-meta-row--date">
        <span className="icn-meta-label">تاریخ:</span>
        <CertField value={formatCertificateMetaDate(f.dateParts)} emptyWidth="10em" />
      </p>
    </div>
  );
}

function CertificateQrBlock({
  qrDataUrl,
  qrPending,
  sealCode,
}: {
  qrDataUrl: string;
  qrPending: boolean;
  sealCode: string;
}) {
  return (
    <div
      className="icn-qr-block"
      aria-hidden={!qrDataUrl}
      data-qr-state={qrPending ? 'loading' : qrDataUrl ? 'ready' : 'none'}
    >
      {qrDataUrl ? (
        <img src={qrDataUrl} alt="" />
      ) : (
        <div className="icn-verify-qr-placeholder">QR</div>
      )}
      {sealCode ? (
        <div className="icn-integrity-code no-print" dir="ltr">
          {sealCode}
        </div>
      ) : null}
    </div>
  );
}

/** مسیر نسبی open-badges را برای QR اسکن‌پذیر روی موبایل مطلق می‌کند. */
export function resolveCertificateQrText(qrPayload: string | undefined): string {
  const text = String(qrPayload || '').trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text) || text.startsWith('{')) return text;
  if (text.startsWith('/') && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${text}`;
  }
  return text;
}

export function useCertificateQrDataUrl(qrPayload: string | undefined): string {
  return useCertificateQr(qrPayload).url;
}

function useCertificateQr(qrPayload: string | undefined): { url: string; pending: boolean } {
  const [url, setUrl] = useState('');
  const [doneFor, setDoneFor] = useState<string | null>(null);
  const text = resolveCertificateQrText(qrPayload);
  useEffect(() => {
    let alive = true;
    setUrl('');
    if (!text) {
      setDoneFor(text);
      return;
    }
    void (async () => {
      try {
        const mod = await import('qrcode');
        // ECC پایین‌تر + رزولوشن بالاتر: URL عمومی طولانی روی کاغذ ۱۸–۳۲mm قابل اسکن بماند
        const dataUrl = await mod.toDataURL(text, { margin: 1, width: 320, errorCorrectionLevel: 'L' });
        if (alive) setUrl(String(dataUrl || ''));
      } catch {
        if (alive) setUrl('');
      } finally {
        if (alive) setDoneFor(text);
      }
    })();
    return () => {
      alive = false;
    };
  }, [text]);
  return { url, pending: doneFor !== text };
}

export function InternshipCertificatePrintSheet({
  data,
  qrDataUrl: qrDataUrlProp,
  sheetDomId,
  protectPreview = false,
}: {
  data: StudentCertificatePrintData;
  qrDataUrl?: string;
  /** چندبرگهٔ گروهی نباید id تکراری داشته باشد */
  sheetDomId?: string;
  /** پیش‌نمایش تعاملی: ضد کپی/راست‌کلیک + blur در صورت تشخیص DevTools */
  protectPreview?: boolean;
}) {
  const f = useMemo(() => buildNationalCertificateFields(data), [data]);
  const qrFromHook = useCertificateQr(data.qrPayload);
  const qrDataUrl = qrDataUrlProp ?? qrFromHook.url;
  const qrPending = qrDataUrlProp === undefined && qrFromHook.pending;
  const certNumber = toPersianDigits(data.certificateNumber);
  const sealCode = String(data.integrity?.publicCode || '').trim();

  const classNames = [
    'internship-certificate-print-sheet',
    'internship-certificate-national-paper',
    sealCode ? 'has-integrity-seal' : '',
    protectPreview ? 'icn-protect-preview' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      id={sheetDomId || 'internship-certificate-print-sheet'}
      className={classNames}
      data-certificate-id={data.certificateId}
      data-certificate-number={data.certificateNumber}
      data-seal={sealCode || undefined}
      dir="rtl"
      onContextMenu={protectPreview ? (e) => e.preventDefault() : undefined}
      onDragStart={protectPreview ? (e) => e.preventDefault() : undefined}
    >
      {sealCode ? (
        <div className="icn-integrity-watermark" aria-hidden>
          <span>{sealCode}</span>
          <span>{sealCode}</span>
          <span>{sealCode}</span>
        </div>
      ) : null}
      <div className="icn-template-layer" aria-hidden>
        <img
          src={CERTIFICATE_BLANK_BG_SRC}
          alt=""
          className="icn-template-img"
          draggable={false}
        />
      </div>

      <div className="icn-content-layer">
        <CertificateMetaBlock f={f} certNumber={certNumber} />
        <CertificateStudentPhoto
          key={`${data.studentUserId}:${data.portraitLookup?.nationalCode ?? data.nationalId}:${data.photoProxyPath ?? data.photoUrl ?? ''}`}
          photoUrl={data.photoUrl}
          photoProxyPath={data.photoProxyPath}
          portraitUrl={data.portrait?.url}
        />
        <CertificateOrgBlock f={f} />
        <CertificateBody f={f} />
        <CertificateSignatures managerName={f.managerName} />
        <CertificateQrBlock qrDataUrl={qrDataUrl} qrPending={qrPending} sealCode={sealCode} />
      </div>
    </div>
  );
}

export function CertificatePrintPreviewBody({
  data,
  protectPreview = false,
}: {
  data: StudentCertificatePrintData;
  protectPreview?: boolean;
}) {
  return <InternshipCertificatePrintSheet data={data} protectPreview={protectPreview} />;
}
