import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import {
  fetchInternshipPermitVerifyHistory,
  PERMIT_VERIFICATION_MODULE_ID,
  verifyInternshipPermit,
  type InternshipPermitVerifyHistoryItem,
  type InternshipPermitVerifyResult,
} from '../../api/permitVerification';
import {
  fetchInternshipLocationReceiptVerifyHistory,
  isLocationApprovalCode,
  isLocationReceiptQrPayload,
  verifyInternshipLocationReceipt,
  type InternshipLocationReceiptVerifyHistoryItem,
  type InternshipLocationReceiptVerifyResult,
} from '../../api/locationVerification';
import {
  fetchCertificateVerifyHistory,
  isCertificateNumber,
  isCertificateQrPayload,
  verifyCertificate,
  type CertificateVerifyResult,
} from '../../api/studentCertificates';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { formatPersianDateTime } from '../../utils/persianDigits';
import { legacyRouteToModuleId } from '../../utils/internshipModuleAccess';
import { useAuth } from '../../context/AuthContext';

type ScanStatus = 'idle' | 'starting' | 'active' | 'unsupported' | 'error';

type VerifyResult =
  | (InternshipPermitVerifyResult & { documentType?: 'permit' })
  | InternshipLocationReceiptVerifyResult
  | CertificateVerifyResult;

type VerifyHistoryRow =
  | (InternshipPermitVerifyHistoryItem & { documentType: 'permit' })
  | (InternshipLocationReceiptVerifyHistoryItem & { documentType: 'location_receipt' })
  | {
      id: string;
      queryType: string;
      certificateNumber: string | null;
      resultStatus: string;
      createdAt: string;
      documentType: 'internship_certificate';
    };

function verifyResultFa(status: string | null | undefined): string {
  const s = String(status || '').trim().toUpperCase();
  const map: Record<string, string> = {
    VALID: 'معتبر',
    MISMATCH: 'عدم تطابق QR',
    VERIFIED: 'معتبر',
    TAMPERED: 'مشکوک / دستکاری‌شده',
    NOT_FOUND: 'یافت نشد',
    NOT_ISSUED: 'صادر نشده',
    NOT_APPROVED: 'تایید نشده',
  };
  return map[s] || s || '—';
}

function verifyChipColor(status: string | null | undefined): 'success' | 'warning' | 'error' | 'default' {
  const s = String(status || '').trim().toUpperCase();
  if (s === 'VERIFIED' || s === 'VALID') return 'success';
  if (s === 'TAMPERED' || s === 'NOT_ISSUED' || s === 'NOT_APPROVED' || s === 'MISMATCH') return 'warning';
  if (s === 'NOT_FOUND') return 'error';
  return 'default';
}

function queryTypeFa(queryType: string | null | undefined): string {
  return String(queryType || '').trim().toLowerCase() === 'scan' ? 'اسکن QR' : 'ورود دستی';
}

function documentTypeFa(documentType: string | null | undefined): string {
  if (documentType === 'location_receipt') return 'رسید محل کارورزی';
  if (documentType === 'internship_certificate') return 'گواهی کارورزی';
  return 'مجوز کارآموزی';
}

function resolveVerifyPayload(payload: { permitNumber?: string; qrPayload?: string }) {
  const code = String(payload.permitNumber || '').trim();
  const qr = String(payload.qrPayload || '').trim();
  if (qr && isCertificateQrPayload(qr)) {
    return { kind: 'certificate' as const, payload: { qrPayload: qr } };
  }
  if (!qr && code && isCertificateQrPayload(code)) {
    return { kind: 'certificate' as const, payload: { qrPayload: code } };
  }
  if (qr && isLocationReceiptQrPayload(qr)) {
    return { kind: 'location' as const, payload };
  }
  if (qr) {
    return { kind: 'permit' as const, payload };
  }
  if (code && isCertificateNumber(code)) {
    return { kind: 'certificate' as const, payload: { certificateNumber: code } };
  }
  if (code && isLocationApprovalCode(code)) {
    return { kind: 'location' as const, payload: { approvalCode: code } };
  }
  return { kind: 'permit' as const, payload };
}

export function InternshipPermitVerifyPage() {
  const { effectiveRoles } = useAuth();
  const { canView } = useInternshipModuleAccess();
  const moduleId =
    legacyRouteToModuleId('workflows/permit-verify', effectiveRoles) || PERMIT_VERIFICATION_MODULE_ID;
  const allowed = canView(moduleId) || canView('location_review');

  const [tab, setTab] = useState<'manual' | 'camera'>('manual');
  const [permitNumber, setPermitNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [history, setHistory] = useState<VerifyHistoryRow[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [scanMessage, setScanMessage] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<{ detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } | null>(
    null,
  );
  const scanTimerRef = useRef<number | null>(null);
  const scanningRef = useRef(false);

  const loadHistory = useCallback(async () => {
    setHistoryBusy(true);
    try {
      const [permitData, locationData, certificateData] = await Promise.all([
        fetchInternshipPermitVerifyHistory(20, 0).catch(() => ({ items: [] as InternshipPermitVerifyHistoryItem[] })),
        fetchInternshipLocationReceiptVerifyHistory(20, 0).catch(() => ({
          items: [] as InternshipLocationReceiptVerifyHistoryItem[],
        })),
        fetchCertificateVerifyHistory(20).catch(() => ({ items: [] as Array<{
          id: string;
          queryType: string;
          certificateNumber: string | null;
          resultStatus: string;
          createdAt: string;
          documentType: string;
        }> })),
      ]);
      const merged: VerifyHistoryRow[] = [
        ...permitData.items.map((item) => ({ ...item, documentType: 'permit' as const })),
        ...locationData.items.map((item) => ({ ...item, documentType: 'location_receipt' as const })),
        ...certificateData.items.map((item) => ({
          id: item.id,
          queryType: item.queryType,
          certificateNumber: item.certificateNumber,
          resultStatus: item.resultStatus,
          createdAt: item.createdAt,
          documentType: 'internship_certificate' as const,
        })),
      ].sort((a, b) => {
        const aTime = 'created_at' in a ? a.created_at : a.createdAt;
        const bTime = 'created_at' in b ? b.created_at : b.createdAt;
        return String(bTime).localeCompare(String(aTime));
      });
      setHistory(merged.slice(0, 20));
    } finally {
      setHistoryBusy(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void loadHistory();
  }, [allowed, loadHistory]);

  const cleanupCamera = useCallback(() => {
    scanningRef.current = false;
    if (scanTimerRef.current != null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectorRef.current = null;
    setScanStatus('idle');
    setScanMessage('');
  }, []);

  useEffect(() => cleanupCamera, [cleanupCamera]);

  const runVerify = useCallback(
    async (payload: { permitNumber?: string; qrPayload?: string }) => {
      setBusy(true);
      setErr('');
      try {
        const resolved = resolveVerifyPayload(payload);
        const data =
          resolved.kind === 'location'
            ? await verifyInternshipLocationReceipt(resolved.payload)
            : resolved.kind === 'certificate'
              ? await verifyCertificate(resolved.payload)
              : await verifyInternshipPermit(resolved.payload);
        setResult(data);
        const assertionUrl =
          resolved.kind === 'certificate' && data && 'assertionUrl' in data
            ? String((data as CertificateVerifyResult).assertionUrl || '').trim()
            : '';
        // لینک را همیشه نشان می‌دهیم؛ باز شدن تب ممکن است توسط popup blocker بسته شود.
        if (assertionUrl && /^https?:\/\//i.test(assertionUrl)) {
          try {
            const opened = window.open(assertionUrl, '_blank', 'noopener,noreferrer');
            if (!opened) {
              setScanMessage(`صفحه تأیید: ${assertionUrl}`);
            }
          } catch {
            setScanMessage(`صفحه تأیید: ${assertionUrl}`);
          }
        }
        await loadHistory();
      } catch (e) {
        const errMsg = (e as Error)?.message || 'خطا در راستی‌آزمایی';
        setErr(errMsg);
        setResult(null);
      } finally {
        setBusy(false);
      }
    },
    [loadHistory],
  );

  const beginCamera = useCallback(async () => {
    try {
      if (!('BarcodeDetector' in window)) {
        setScanStatus('unsupported');
        setScanMessage('مرورگر شما اسکن QR دوربین را پشتیبانی نمی‌کند. از ورود دستی کد مجوز استفاده کنید.');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanStatus('unsupported');
        setScanMessage('دسترسی به دوربین در این محیط در دسترس نیست.');
        return;
      }

      const DetectorCtor = (window as Window & { BarcodeDetector?: new (opts: { formats: string[] }) => typeof detectorRef.current })
        .BarcodeDetector;
      if (!DetectorCtor) {
        setScanStatus('unsupported');
        setScanMessage('مرورگر شما اسکن QR دوربین را پشتیبانی نمی‌کند.');
        return;
      }

      cleanupCamera();
      const detector = new DetectorCtor({ formats: ['qr_code'] });
      detectorRef.current = detector;
      setScanStatus('starting');
      setScanMessage('');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setScanStatus('active');
      setScanMessage('دوربین فعال است. QR روی مجوز، رسید محل کارورزی، یا گواهی را در کادر قرار دهید.');
      scanningRef.current = true;

      const loop = async () => {
        if (!scanningRef.current || !videoRef.current || !detectorRef.current) return;
        try {
          const codes = await detectorRef.current.detect(videoRef.current);
          const text = String(codes?.[0]?.rawValue || '').trim();
          if (text) {
            scanningRef.current = false;
            await runVerify({ qrPayload: text });
            cleanupCamera();
            return;
          }
        } catch {
          // ignore per-frame detection errors
        }
        if (scanningRef.current) {
          scanTimerRef.current = window.setTimeout(loop, 800);
        }
      };

      scanTimerRef.current = window.setTimeout(loop, 600);
    } catch (e) {
      cleanupCamera();
      setScanStatus('error');
      setScanMessage((e as Error)?.message || 'عدم دسترسی به دوربین');
    }
  }, [cleanupCamera, runVerify]);

  useEffect(() => {
    if (tab !== 'camera') cleanupCamera();
  }, [cleanupCamera, tab]);

  const statusChipColor = useMemo(() => verifyChipColor(result?.verificationStatus), [result]);

  if (!allowed) {
    return (
      <Stack spacing={2}>
        <Alert severity="warning" sx={{ borderRadius: 2 }}>
          دسترسی شما به «راستی‌آزمایی مجوز / رسید محل کارورزی» فعال نیست. از بخش مدیریت دسترسی نقش‌ها قابل تنظیم است.
        </Alert>
        <Alert severity="info" sx={{ borderRadius: 2 }}>
          استعلام گواهینامه کارورزی نیاز به نقش یا ورود به سامانه ندارد.{' '}
          <a href="/api/v1/internship/open-badges/inquiry">استعلام گواهینامه</a>
        </Alert>
      </Stack>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={800}>
            راستی‌آزمایی مجوز، رسید و گواهی کارورزی
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.8 }}>
            با اسکن QR روی مجوز، رسید تایید محل کارورزی، یا گواهی پایان دوره — یا وارد کردن کد یا نشانی
            نشان — اصالت را بررسی کنید. اسکن گواهی، صفحه عمومی تأیید را هم باز می‌کند.
          </Typography>

          <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mt: 2 }}>
            <Tab value="manual" label="ورود دستی کد" />
            <Tab value="camera" label="اسکن QR با دوربین" icon={<QrCodeScannerOutlinedIcon />} iconPosition="start" />
          </Tabs>

          {tab === 'manual' ? (
            <Box sx={{ mt: 2, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                label="کد مجوز / رسید / گواهی"
                value={permitNumber}
                onChange={(e) => setPermitNumber(e.target.value)}
                size="small"
                sx={{ minWidth: 280 }}
                placeholder="INT-1405-... یا LOC-1405-... یا CERT-1405-... یا نشانی Open Badge"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && String(permitNumber).trim() && !busy) {
                    void runVerify({ permitNumber: permitNumber.trim() });
                  }
                }}
              />
              <Button
                variant="contained"
                disabled={busy || !String(permitNumber).trim()}
                onClick={() => void runVerify({ permitNumber: permitNumber.trim() })}
              >
                استعلام
              </Button>
            </Box>
          ) : (
            <Box sx={{ mt: 2 }}>
              <Stack direction="row" spacing={1.25} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
                <Button
                  variant="contained"
                  disabled={scanStatus === 'active' || scanStatus === 'starting' || busy}
                  onClick={() => void beginCamera()}
                >
                  شروع اسکن
                </Button>
                <Button variant="outlined" onClick={cleanupCamera} disabled={scanStatus === 'idle'}>
                  توقف دوربین
                </Button>
              </Stack>

              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: 520,
                  borderRadius: 3,
                  overflow: 'hidden',
                  bgcolor: '#111',
                  aspectRatio: '4 / 3',
                }}
              >
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  autoPlay
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
                {scanStatus === 'active' ? (
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: '12%',
                      border: '2px dashed rgba(16,185,129,0.85)',
                      borderRadius: 2,
                      pointerEvents: 'none',
                      boxShadow: '0 0 0 9999px rgba(0,0,0,0.35)',
                    }}
                  />
                ) : null}
                {scanStatus === 'starting' ? (
                  <Stack
                    alignItems="center"
                    justifyContent="center"
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      bgcolor: 'rgba(0,0,0,0.55)',
                    }}
                  >
                    <CircularProgress size={32} sx={{ color: '#fff' }} />
                    <Typography variant="caption" sx={{ color: '#fff', mt: 1 }}>
                      در حال راه‌اندازی دوربین…
                    </Typography>
                  </Stack>
                ) : null}
              </Box>

              {scanMessage ? (
                <Alert
                  severity={
                    scanStatus === 'error' ? 'error' : scanStatus === 'unsupported' ? 'warning' : 'info'
                  }
                  sx={{ mt: 1.5 }}
                >
                  {scanMessage}
                </Alert>
              ) : null}

              {scanStatus === 'unsupported' ? (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, lineHeight: 1.8 }}>
                  برای استعلام بدون دوربین، به تب «ورود دستی کد» بروید یا محتوای QR را در فیلد زیر paste کنید.
                </Typography>
              ) : null}

              <TextField
                label="محتوای QR (JSON) — جایگزین دستی"
                multiline
                minRows={2}
                fullWidth
                size="small"
                sx={{ mt: 1.5 }}
                placeholder="نشانی Open Badge گواهی، یا JSON مجوز / رسید / گواهی"
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && !busy) void runVerify({ qrPayload: v });
                }}
              />
            </Box>
          )}

          {busy ? <CircularProgress size={22} sx={{ mt: 2 }} /> : null}

          {err ? (
            <Alert severity="error" sx={{ mt: 2 }}>
              {err}
            </Alert>
          ) : null}

          {result ? (
            <Box sx={{ mt: 2.5, p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
                <Typography fontWeight={800}>نتیجه استعلام</Typography>
                <Chip size="small" color={statusChipColor} label={verifyResultFa(result.verificationStatus)} />
                <Chip
                  size="small"
                  variant="outlined"
                  label={documentTypeFa(
                    result.documentType ||
                      ('permit' in result && result.permit
                        ? 'permit'
                        : 'certificate' in result && result.certificate
                          ? 'internship_certificate'
                          : 'location_receipt'),
                  )}
                />
              </Stack>
              {'permit' in result && result.permit ? (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 1.25,
                  }}
                >
                  <Typography variant="body2">
                    <strong>کد مجوز:</strong> {result.permit.permitNumber || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>مدرسه:</strong> {result.permit.school || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>استان / منطقه:</strong>{' '}
                    {[result.permit.province, result.permit.region].filter(Boolean).join(' — ') || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>شیوه اجرای دوره:</strong> {result.permit.periodTypeFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>محل اجرا:</strong> {result.permit.locationScopeFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>زمان صدور:</strong> {formatPersianDateTime(result.permit.issuedAt)}
                  </Typography>
                </Box>
              ) : null}
              {'certificate' in result && result.certificate ? (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 1.25,
                  }}
                >
                  {result.confirmationFa ? (
                    <Typography variant="body1" fontWeight={800} sx={{ gridColumn: '1 / -1' }}>
                      {result.confirmationFa}
                    </Typography>
                  ) : null}
                  <Typography variant="body2">
                    <strong>شماره گواهی:</strong> {result.certificate.certificateNumber || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>هنرجو:</strong> {result.printSummary?.studentName || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>مدرسه:</strong> {result.printSummary?.school || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>استان / منطقه:</strong>{' '}
                    {[result.printSummary?.province, result.printSummary?.region].filter(Boolean).join(' — ') || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>نمره نهایی:</strong>{' '}
                    {result.printSummary?.finalScore != null ? String(result.printSummary.finalScore) : '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>قبولی:</strong> {result.printSummary?.passStatusFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>زمان صدور:</strong> {formatPersianDateTime(result.certificate.issuedAt)}
                  </Typography>
                  {result.assertionUrl ? (
                    <Typography variant="body2" sx={{ gridColumn: '1 / -1' }}>
                      <a href={result.assertionUrl} target="_blank" rel="noreferrer">
                        صفحه عمومی تأیید گواهینامه
                      </a>
                    </Typography>
                  ) : null}
                </Box>
              ) : null}
              {'locationReceipt' in result && result.locationReceipt ? (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 1.25,
                  }}
                >
                  <Typography variant="body2">
                    <strong>کد تایید:</strong> {result.locationReceipt.approvalCode || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>وضعیت:</strong> {result.locationReceipt.statusFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>هنرجو:</strong> {result.locationReceipt.studentName || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>مدرسه:</strong> {result.locationReceipt.school || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>استان / منطقه:</strong>{' '}
                    {[result.locationReceipt.province, result.locationReceipt.region].filter(Boolean).join(' — ') || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>مدل تأیید محل:</strong> {result.locationReceipt.approvalModeFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>نوع ارگان:</strong> {result.locationReceipt.orgTypeFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>آدرس محل:</strong> {result.locationReceipt.orgAddress || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>محل کارورزی:</strong> {result.locationReceipt.orgName || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>تاریخ تایید:</strong> {formatPersianDateTime(result.locationReceipt.managerDecisionAt)}
                  </Typography>
                </Box>
              ) : null}
            </Box>
          ) : null}
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Typography fontWeight={800}>تاریخچه استعلام‌های شما</Typography>
            {historyBusy ? <CircularProgress size={20} /> : null}
          </Stack>
          <Divider sx={{ mb: 1.5 }} />
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 720 }}>
              <TableHead>
                <TableRow>
                  <TableCell>زمان</TableCell>
                  <TableCell>نوع سند</TableCell>
                  <TableCell>کد</TableCell>
                  <TableCell>نوع استعلام</TableCell>
                  <TableCell>نتیجه</TableCell>
                  <TableCell>مدرسه</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.map((row) => (
                  <TableRow key={`${row.documentType}-${row.id}`} hover>
                    <TableCell>
                      {formatPersianDateTime(
                        'created_at' in row ? row.created_at : row.createdAt,
                      )}
                    </TableCell>
                    <TableCell>{documentTypeFa(row.documentType)}</TableCell>
                    <TableCell>
                      {row.documentType === 'permit'
                        ? row.permit_number || '—'
                        : row.documentType === 'internship_certificate'
                          ? row.certificateNumber || '—'
                          : row.approval_code || '—'}
                    </TableCell>
                    <TableCell>{queryTypeFa(row.query_type ?? row.queryType)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={verifyChipColor(
                          row.documentType === 'internship_certificate' ? row.resultStatus : row.result_status,
                        )}
                        label={verifyResultFa(
                          row.documentType === 'internship_certificate' ? row.resultStatus : row.result_status,
                        )}
                      />
                    </TableCell>
                    <TableCell>
                      {row.documentType === 'internship_certificate'
                        ? '—'
                        : row.school || '—'}
                    </TableCell>
                  </TableRow>
                ))}
                {!history.length && !historyBusy ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                        هنوز استعلامی ثبت نشده است.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>
    </Stack>
  );
}
