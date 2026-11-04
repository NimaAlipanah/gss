import { useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
} from '@mui/material';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import {
  fetchInternshipPermitPrintData,
  type InternshipPermitPrintData,
} from '../api/permitVerification';
import { fetchLocationPrintData, fetchIntroductionLetterPrintData, type LocationApprovalPrintData, type IntroductionLetterPrintData } from '../api/internship';
import { InternshipPermitPrintSheet, usePermitQrDataUrl } from '../components/InternshipPermitPrintSheet';
import { LocationPrintPreviewBody } from '../components/InternshipLocationApprovalPrintSheet';
import {
  LocationRegistrationDetailPrintPreviewBody,
  type LocationRegistrationDetailPrintData,
} from '../components/InternshipLocationRegistrationDetailPrintSheet';
import { IntroductionLetterPrintPreviewBody } from '../components/InternshipIntroductionLetterPrintSheet';
import { CertificatePrintPreviewBody } from '../components/InternshipCertificatePrintSheet';
import {
  confirmCertificatePrint,
  fetchCertificatePrintData,
  type StudentCertificatePrintData,
} from '../api/studentCertificates';
import { printInternshipCertificateLandscape } from '../utils/printInternshipCertificateLandscape';
import '../styles/internshipPermitPrint.css';
import '../styles/internshipCertificatePrint.css';

const PERMIT_PRINT_STYLE_ID = 'internship-permit-print-styles';
const LOCATION_PRINT_STYLE_ID = 'internship-location-print-styles';
const LOCATION_DETAIL_PRINT_STYLE_ID = 'internship-location-detail-print-styles';
const INTRO_LETTER_PRINT_STYLE_ID = 'internship-intro-letter-print-styles';
const CERTIFICATE_PRINT_STYLE_ID = 'internship-certificate-print-styles';

type PrintKind = 'permit' | 'location' | 'location-detail' | 'introduction-letter' | 'certificate';

function ensurePrintStyles(kind: PrintKind) {
  if (typeof document === 'undefined') return;
  const id =
    kind === 'permit'
      ? PERMIT_PRINT_STYLE_ID
      : kind === 'location-detail'
        ? LOCATION_DETAIL_PRINT_STYLE_ID
        : kind === 'introduction-letter'
          ? INTRO_LETTER_PRINT_STYLE_ID
          : kind === 'certificate'
            ? CERTIFICATE_PRINT_STYLE_ID
            : LOCATION_PRINT_STYLE_ID;
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  if (kind === 'certificate') {
    style.textContent = `@media print {
    body.internship-certificate-print-mode * { visibility: hidden !important; }
    body.internship-certificate-print-mode #internship-certificate-print-sheet,
    body.internship-certificate-print-mode #internship-certificate-print-sheet * { visibility: visible !important; }
    body.internship-certificate-print-mode #internship-certificate-print-sheet {
      position: fixed !important;
      left: 0 !important;
      top: 0 !important;
      width: 297mm !important;
      height: 210mm !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
    }
  }`;
  } else if (kind === 'permit') {
    style.textContent = `@media print {
    body.internship-permit-print-mode * { visibility: hidden !important; }
    body.internship-permit-print-mode #internship-permit-certificate,
    body.internship-permit-print-mode #internship-permit-certificate * { visibility: visible !important; }
  }`;
  } else if (kind === 'location-detail') {
    style.textContent = `@media print {
    body.internship-location-detail-print-mode * { visibility: hidden !important; }
    body.internship-location-detail-print-mode #internship-location-detail-certificate,
    body.internship-location-detail-print-mode #internship-location-detail-certificate * { visibility: visible !important; }
  }`;
  } else if (kind === 'introduction-letter') {
    style.textContent = `@media print {
    body.internship-intro-letter-print-mode * { visibility: hidden !important; }
    body.internship-intro-letter-print-mode #internship-introduction-letter,
    body.internship-intro-letter-print-mode #internship-introduction-letter * { visibility: visible !important; }
  }`;
  } else {
    style.textContent = `@media print {
    body.internship-location-print-mode * { visibility: hidden !important; }
    body.internship-location-print-mode #internship-location-certificate,
    body.internship-location-print-mode #internship-location-certificate * { visibility: visible !important; }
  }`;
  }
  document.head.appendChild(style);
}

function PermitPrintPreviewBody({ data }: { data: InternshipPermitPrintData }) {
  const qrDataUrl = usePermitQrDataUrl(data.qrPayload);
  return <InternshipPermitPrintSheet data={data} qrDataUrl={qrDataUrl} />;
}

/**
 * MUI Dialog فقط وقتی open=true رندر می‌شود تا با درخت legacy تداخل removeChild ندهد
 * (الگوی HqEmbedController).
 */
export function InternshipPermitPrintHost() {
  const auth = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<PrintKind>('permit');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [permitData, setPermitData] = useState<InternshipPermitPrintData | null>(null);
  const [locationData, setLocationData] = useState<LocationApprovalPrintData | null>(null);
  const [locationDetailData, setLocationDetailData] = useState<LocationRegistrationDetailPrintData | null>(null);
  const [introductionLetterData, setIntroductionLetterData] = useState<IntroductionLetterPrintData | null>(null);
  const [certificateData, setCertificateData] = useState<StudentCertificatePrintData | null>(null);
  const [certificateId, setCertificateId] = useState('');
  /** مثل کارنامه: قبل از چاپ remount از props سرور تا ویرایش DevTools بی‌اثر شود */
  const [certificatePrintKey, setCertificatePrintKey] = useState(0);
  const [printing, setPrinting] = useState(false);

  const close = useCallback(() => {
    setOpen(false);
    setError('');
    setPermitData(null);
    setLocationData(null);
    setLocationDetailData(null);
    setIntroductionLetterData(null);
    setCertificateData(null);
    setCertificateId('');
    setPrinting(false);
  }, []);

  const handlePrint = useCallback(() => {
    if (typeof window === 'undefined') return;

    if (kind === 'certificate') {
      const id = certificateId || String(certificateData?.certificateId || '').trim();
      if (!id) return;
      setPrinting(true);
      setError('');
      void (async () => {
        try {
          const confirmed = await confirmCertificatePrint(id);
          flushSync(() => {
            setCertificateData(confirmed.printData);
            setCertificatePrintKey((k) => k + 1);
          });
          // یک فریم صبر تا DOM از دادهٔ سرور ساخته شود
          await new Promise<void>((resolve) => {
            window.requestAnimationFrame(() => resolve());
          });
          const sheet = document.getElementById('internship-certificate-print-sheet');
          if (!sheet) {
            setError('برگه گواهی برای چاپ آماده نشد.');
            return;
          }
          await printInternshipCertificateLandscape(sheet);
        } catch (e) {
          setError((e as Error)?.message || 'تأیید سرور برای چاپ ناموفق بود');
        } finally {
          setPrinting(false);
        }
      })();
      return;
    }

    if (!window.print) return;

    const bodyClass =
      kind === 'permit'
        ? 'internship-permit-print-mode'
        : kind === 'location-detail'
          ? 'internship-location-detail-print-mode'
          : kind === 'introduction-letter'
            ? 'internship-intro-letter-print-mode'
            : 'internship-location-print-mode';
    ensurePrintStyles(kind);

    document.documentElement.classList.add(bodyClass);
    document.body.classList.add(bodyClass);
    const cleanup = () => {
      document.documentElement.classList.remove(bodyClass);
      document.body.classList.remove(bodyClass);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }, [kind, certificateId, certificateData?.certificateId]);

  useEffect(() => {
    if (!auth) return undefined;
    ensurePrintStyles('permit');
    ensurePrintStyles('location');
    ensurePrintStyles('location-detail');
    ensurePrintStyles('introduction-letter');
    ensurePrintStyles('certificate');

    const onPermitOpen = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ caseId?: string; itemId?: string }>).detail || {};
      const caseId = String(detail.caseId || '').trim();
      const itemId = String(detail.itemId || '').trim();
      if (!caseId || !itemId) return;

      setKind('permit');
      setOpen(true);
      setLoading(true);
      setError('');
      setPermitData(null);
      setLocationData(null);
      setLocationDetailData(null);
      setIntroductionLetterData(null);
      setCertificateData(null);
      try {
        const payload = await fetchInternshipPermitPrintData({ caseId, itemId });
        setPermitData(payload);
      } catch (e) {
        setError((e as Error)?.message || 'بارگذاری مجوز برای چاپ ناموفق بود');
      } finally {
        setLoading(false);
      }
    };

    const onLocationOpen = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ registrationId?: string }>).detail || {};
      const registrationId = String(detail.registrationId || '').trim();
      if (!registrationId) return;

      setKind('location');
      setOpen(true);
      setLoading(true);
      setError('');
      setPermitData(null);
      setLocationData(null);
      setLocationDetailData(null);
      setIntroductionLetterData(null);
      setCertificateData(null);
      try {
        const payload = await fetchLocationPrintData(registrationId);
        setLocationData(payload);
      } catch (e) {
        setError((e as Error)?.message || 'بارگذاری رسید تایید ناموفق بود');
      } finally {
        setLoading(false);
      }
    };

    const onLocationDetailOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ printData?: LocationRegistrationDetailPrintData }>).detail || {};
      const printData = detail.printData;
      if (!printData || !Array.isArray(printData.sections)) return;

      setKind('location-detail');
      setOpen(true);
      setLoading(false);
      setError('');
      setPermitData(null);
      setLocationData(null);
      setLocationDetailData(printData);
      setIntroductionLetterData(null);
      setCertificateData(null);
    };

    const onIntroductionLetterOpen = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ registrationId?: string }>).detail || {};
      const registrationId = String(detail.registrationId || '').trim();
      if (!registrationId) return;

      setKind('introduction-letter');
      setOpen(true);
      setLoading(true);
      setError('');
      setPermitData(null);
      setLocationData(null);
      setLocationDetailData(null);
      setIntroductionLetterData(null);
      setCertificateData(null);
      try {
        const payload = await fetchIntroductionLetterPrintData(registrationId);
        setIntroductionLetterData(payload);
      } catch (e) {
        setError((e as Error)?.message || 'بارگذاری معرفینامه برای چاپ ناموفق بود');
      } finally {
        setLoading(false);
      }
    };

    const onCertificateOpen = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ certificateId?: string }>).detail || {};
      const id = String(detail.certificateId || '').trim();
      if (!id) return;

      setKind('certificate');
      setOpen(true);
      setLoading(true);
      setError('');
      setPermitData(null);
      setLocationData(null);
      setLocationDetailData(null);
      setIntroductionLetterData(null);
      setCertificateData(null);
      setCertificateId(id);
      setCertificatePrintKey(0);
      try {
        const payload = await fetchCertificatePrintData(id);
        setCertificateData(payload);
      } catch (e) {
        setError((e as Error)?.message || 'بارگذاری گواهی برای چاپ ناموفق بود');
      } finally {
        setLoading(false);
      }
    };

    window.addEventListener('internship:open-permit-print', onPermitOpen);
    window.addEventListener('internship:open-location-print', onLocationOpen);
    window.addEventListener('internship:open-location-detail-print', onLocationDetailOpen);
    window.addEventListener('internship:open-introduction-letter-print', onIntroductionLetterOpen);
    window.addEventListener('internship:open-certificate-print', onCertificateOpen);
    return () => {
      window.removeEventListener('internship:open-permit-print', onPermitOpen);
      window.removeEventListener('internship:open-location-print', onLocationOpen);
      window.removeEventListener('internship:open-location-detail-print', onLocationDetailOpen);
      window.removeEventListener('internship:open-introduction-letter-print', onIntroductionLetterOpen);
      window.removeEventListener('internship:open-certificate-print', onCertificateOpen);
    };
  }, [auth]);

  if (!auth || !open) return null;

  const title =
    kind === 'certificate'
      ? 'پیش\u200cنمایش گواهی — آماده چاپ'
      : kind === 'introduction-letter'
        ? 'پیش\u200cنمایش معرفینامه کارآموزی — آماده چاپ'
        : kind === 'location-detail'
          ? 'پیش\u200cنمایش فرم محل کارورزی — آماده چاپ'
          : kind === 'location'
            ? 'پیش\u200cنمایش رسید تایید — آماده چاپ'
            : 'پیش\u200cنمایش مجوز — آماده چاپ';
  const printLabel =
    kind === 'certificate'
      ? 'پرینت گواهی'
      : kind === 'introduction-letter'
        ? 'پرینت معرفینامه'
        : kind === 'location-detail'
          ? 'پرینت محل کارورزی'
          : kind === 'location'
            ? 'پرینت رسید'
            : 'پرینت مجوز';
  const hasData =
    kind === 'certificate'
      ? Boolean(certificateData)
      : kind === 'introduction-letter'
        ? Boolean(introductionLetterData)
        : kind === 'location-detail'
          ? Boolean(locationDetailData)
          : kind === 'location'
            ? Boolean(locationData)
            : Boolean(permitData);
  const dialogMaxWidth = kind === 'certificate' ? 'lg' : 'md';

  return (
    <ThemeProvider storageKey="internship-theme" defaultMode="light">
      <Dialog open={open} onClose={close} fullWidth maxWidth={dialogMaxWidth}>
        <DialogTitle sx={{ fontWeight: 900 }}>{title}</DialogTitle>
        <DialogContent dividers sx={{ bgcolor: '#f8fafc' }}>
          {loading ? (
            <Stack alignItems="center" py={6}>
              <CircularProgress />
            </Stack>
          ) : error ? (
            <Alert severity="error">{error}</Alert>
          ) : kind === 'introduction-letter' && introductionLetterData ? (
            <Box sx={{ py: 1 }}>
              <IntroductionLetterPrintPreviewBody data={introductionLetterData} />
            </Box>
          ) : kind === 'location-detail' && locationDetailData ? (
            <Box sx={{ py: 1 }}>
              <LocationRegistrationDetailPrintPreviewBody data={locationDetailData} />
            </Box>
          ) : kind === 'location' && locationData ? (
            <Box sx={{ py: 1 }}>
              <LocationPrintPreviewBody data={locationData} />
            </Box>
          ) : kind === 'permit' && permitData ? (
            <Box sx={{ py: 1 }}>
              <PermitPrintPreviewBody data={permitData} />
            </Box>
          ) : kind === 'certificate' && certificateData ? (
            <Box sx={{ py: 1, display: 'flex', justifyContent: 'center' }}>
              <Box sx={{ width: '100%', maxWidth: 920 }}>
                <CertificatePrintPreviewBody
                  key={certificatePrintKey}
                  data={certificateData}
                  protectPreview
                />
              </Box>
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 2, py: 1.5 }}>
          <Button onClick={close} startIcon={<CloseOutlinedIcon />} color="inherit">
            بستن
          </Button>
          <Button
            onClick={handlePrint}
            variant="contained"
            color="success"
            startIcon={printing ? <CircularProgress size={18} color="inherit" /> : <PrintOutlinedIcon />}
            disabled={!hasData || loading || printing}
          >
            {printing ? 'در حال تأیید سرور…' : printLabel}
          </Button>
        </DialogActions>
      </Dialog>
    </ThemeProvider>
  );
}
