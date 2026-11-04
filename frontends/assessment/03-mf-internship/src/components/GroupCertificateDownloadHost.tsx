import { useEffect, useRef } from 'react';
import { InternshipCertificatePrintSheet } from './InternshipCertificatePrintSheet';
import type { StudentCertificatePrintData } from '../api/studentCertificates';
import {
  downloadCertificateSheetsPngZip,
  type GroupCertificateDownloadKind,
  waitCertificateSheetsReady,
} from '../utils/groupCertificateDownload';
import { printInternshipCertificateSheetsLandscape } from '../utils/printInternshipCertificateLandscape';
import { toPersianDigits } from '../utils/persianDigits';
import '../styles/internshipCertificatePrint.css';

export type GroupCertificateDownloadJob = {
  nonce: number;
  kind: GroupCertificateDownloadKind;
  items: StudentCertificatePrintData[];
  zipBaseName: string;
};

export function GroupCertificateDownloadHost({
  job,
  onProgress,
  onSettled,
}: {
  job: GroupCertificateDownloadJob | null;
  onProgress: (message: string) => void;
  onSettled: (error?: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const runningRef = useRef(0);

  useEffect(() => {
    if (!job || job.items.length === 0) return undefined;
    const nonce = job.nonce;
    runningRef.current = nonce;
    let cancelled = false;

    const run = async () => {
      const root = rootRef.current;
      if (!root) throw new Error('محل رندر گواهی‌ها آماده نشد.');
      onProgress('در حال آماده‌سازی برگه‌های گواهی…');
      const sheets = await waitCertificateSheetsReady(root, job.items.length);
      if (cancelled || runningRef.current !== nonce) return;

      if (job.kind === 'single-pdf') {
        onProgress('در حال باز کردن گفتگوی چاپ…');
        await printInternshipCertificateSheetsLandscape(sheets);
        return;
      }

      onProgress(`در حال ساخت فایل‌های تکی (${toPersianDigits(sheets.length)} تصویر)…`);
      await downloadCertificateSheetsPngZip(sheets, job.zipBaseName, (done, total) => {
        onProgress(`در حال ساخت فایل ${toPersianDigits(done)} از ${toPersianDigits(total)}…`);
      });
    };

    void run()
      .then(() => {
        if (!cancelled && runningRef.current === nonce) onSettled();
      })
      .catch((err) => {
        if (!cancelled && runningRef.current === nonce) {
          onSettled((err as Error)?.message || 'دریافت گروهی گواهی ناموفق بود.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [job, onProgress, onSettled]);

  if (!job?.items.length) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden
      style={{
        position: 'fixed',
        left: '-140vw',
        top: 0,
        width: '297mm',
        zIndex: -1,
        pointerEvents: 'none',
      }}
    >
      {job.items.map((data) => (
        <InternshipCertificatePrintSheet
          key={data.certificateId}
          data={data}
          sheetDomId={`internship-certificate-print-sheet-${data.certificateId}`}
        />
      ))}
    </div>
  );
}
