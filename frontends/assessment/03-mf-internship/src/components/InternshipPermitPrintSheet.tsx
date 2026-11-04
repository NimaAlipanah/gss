import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Box, Typography } from '@mui/material';
import type { InternshipPermitPrintData } from '../api/permitVerification';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';
import { formatPersianDateTime, toPersianDigits } from '../utils/persianDigits';

export const PERMIT_PRINT_LOGO_SRC = `${import.meta.env.BASE_URL}branding/fani.png`;

const cellBorder = '1px solid #1a1a1a';
const fontFamily = '"Vazirmatn", "B Nazanin", "Tahoma", sans-serif';
const HEADER_SIDE_COL = '26%';
const HEADER_CENTER_COL = '48%';

const headerSideInnerSx = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  textAlign: 'center',
} as const;

const PERIOD_LABELS: Record<string, string> = {
  summer: 'تابستان',
  during_year: 'ضمن سال',
  midyear: 'ضمن سال',
  extracurricular: 'فوق برنامه',
};

const thStyle: CSSProperties = {
  border: cellBorder,
  padding: '4px 5px',
  fontSize: 8.5,
  verticalAlign: 'middle',
  background: '#fff',
};

const dataLabelStyle: CSSProperties = {
  border: cellBorder,
  padding: '4px 6px',
  fontSize: 8.5,
  fontWeight: 800,
  background: '#eef6fb',
  color: '#1e293b',
  width: '24%',
  whiteSpace: 'nowrap',
  verticalAlign: 'middle',
};

const dataValueStyle: CSSProperties = {
  border: cellBorder,
  padding: '4px 8px',
  fontSize: 9,
  fontWeight: 600,
  color: '#0f172a',
  verticalAlign: 'middle',
};

function gradeFa(grade: string | null | undefined): string {
  const g = String(grade || '').trim();
  if (g === '11') return 'پایه یازدهم';
  if (g === '12') return 'پایه دوازدهم';
  return g ? `پایه ${toPersianDigits(g)}` : '—';
}

function periodFa(data: InternshipPermitPrintData): string {
  const raw = String(data.periodType || '').trim();
  return data.periodTypeFa && data.periodTypeFa !== raw
    ? data.periodTypeFa
    : PERIOD_LABELS[raw] || data.periodTypeFa || raw || '—';
}

function PermitHeaderBlock({
  data,
  title,
  qrDataUrl,
}: {
  data: InternshipPermitPrintData;
  title: string;
  qrDataUrl: string;
}) {
  const schoolLine = data.school
    ? `هنرستان ${data.school}${data.schoolStageTypeLabel ? ` (${data.schoolStageTypeLabel})` : ''}`
    : '';
  const territoryLine = [data.province, data.region].filter(Boolean).join(' — ');

  return (
    <Box className="internship-permit-header" sx={{ mb: 0.75 }}>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontFamily,
          border: cellBorder,
          tableLayout: 'fixed',
        }}
      >
        <colgroup>
          <col style={{ width: HEADER_SIDE_COL }} />
          <col style={{ width: HEADER_CENTER_COL }} />
          <col style={{ width: HEADER_SIDE_COL }} />
        </colgroup>
        <tbody>
          <tr>
            <td style={{ ...thStyle, textAlign: 'center', verticalAlign: 'middle' }}>
              <Box className="internship-permit-header-side" sx={{ ...headerSideInnerSx, py: 0.5 }}>
                <Box
                  component="img"
                  src={PERMIT_PRINT_LOGO_SRC}
                  alt="لوگو آموزش فنی و حرفه‌ای"
                  sx={{ width: 68, height: 'auto', display: 'block', mx: 'auto', mb: 0.5 }}
                />
                <Typography
                  sx={{
                    fontSize: 8,
                    fontWeight: 900,
                    lineHeight: 1.35,
                    color: '#1a1a1a',
                    width: '100%',
                    textAlign: 'center',
                  }}
                >
                  وزارت آموزش و پرورش
                </Typography>
                <Typography
                  sx={{
                    fontSize: 7.5,
                    fontWeight: 700,
                    lineHeight: 1.35,
                    color: '#334155',
                    mt: 0.25,
                    width: '100%',
                    textAlign: 'center',
                  }}
                >
                  {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
                </Typography>
              </Box>
            </td>

            <td style={{ ...thStyle, textAlign: 'center', verticalAlign: 'middle', borderRight: cellBorder }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, py: 0.25 }}>
                <Typography
                  className="internship-permit-header-title"
                  sx={{ fontSize: 13, fontWeight: 900, lineHeight: 1.4, color: '#0d1b2a' }}
                >
                  مجوز رسمی برگزاری دوره کارآموزی / کارورزی
                </Typography>
                <Typography sx={{ fontSize: 9, fontWeight: 800, lineHeight: 1.4, color: '#1565c0' }}>
                  {title}
                </Typography>
                {schoolLine ? (
                  <Typography sx={{ fontSize: 8.5, fontWeight: 800, lineHeight: 1.35, color: '#1565c0' }}>
                    {schoolLine}
                  </Typography>
                ) : null}
                {territoryLine ? (
                  <Typography sx={{ fontSize: 8, fontWeight: 700, lineHeight: 1.35, color: '#475569' }}>
                    {territoryLine}
                  </Typography>
                ) : null}
              </Box>
            </td>

            <td style={{ ...thStyle, textAlign: 'center', verticalAlign: 'middle', borderRight: cellBorder }}>
              <Box className="internship-permit-header-side internship-permit-qr" sx={{ ...headerSideInnerSx, py: 0.25 }}>
                {qrDataUrl ? (
                  <Box
                    component="img"
                    src={qrDataUrl}
                    alt="QR اعتبارسنجی"
                    sx={{
                      width: 72,
                      height: 72,
                      border: '1px solid #94a3b8',
                      bgcolor: '#fff',
                      display: 'block',
                      mx: 'auto',
                      p: 0.25,
                    }}
                  />
                ) : null}
                <Typography
                  sx={{ fontSize: 7, color: '#64748b', mt: 0.35, fontWeight: 700, width: '100%', textAlign: 'center' }}
                >
                  QR اعتبارسنجی
                </Typography>
                <Box
                  sx={{
                    mt: 0.75,
                    mx: 'auto',
                    width: '100%',
                    maxWidth: 150,
                    border: `1.5px solid ${cellBorder}`,
                    bgcolor: '#f8fafc',
                    px: 0.75,
                    py: 0.5,
                    textAlign: 'center',
                  }}
                >
                  <Typography sx={{ fontSize: 7, fontWeight: 800, color: '#334155', textAlign: 'center' }}>
                    کد مجوز
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 8,
                      fontWeight: 900,
                      fontFamily: 'ui-monospace, monospace',
                      color: '#0f172a',
                      lineHeight: 1.35,
                      wordBreak: 'break-all',
                      textAlign: 'center',
                    }}
                  >
                    {data.permitNumber}
                  </Typography>
                </Box>
              </Box>
            </td>
          </tr>
        </tbody>
      </table>
    </Box>
  );
}

export function InternshipPermitPrintSheet({
  data,
  qrDataUrl,
}: {
  data: InternshipPermitPrintData;
  qrDataUrl: string;
}) {
  const range = useMemo(() => {
    if (data.planStartDate && data.planEndDate) {
      return `از ${toPersianDigits(data.planStartDate)} تا ${toPersianDigits(data.planEndDate)}`;
    }
    return toPersianDigits(data.planStartDate || data.planEndDate || '—');
  }, [data.planStartDate, data.planEndDate]);

  const title = data.planTitle || data.caseTitle || 'مجوز دوره کارآموزی / کارورزی';
  const hours = data.courseHours ? `${toPersianDigits(String(data.courseHours))} ساعت` : '—';
  const showDescription =
    Boolean(data.planDescription) &&
    String(data.planDescription).trim() !== String(title).trim();

  const rows: Array<{ label: string; value: string }> = [
    { label: 'نام مدرسه', value: data.school || '—' },
    { label: 'کد مدرسه', value: toPersianDigits(data.schoolLocalId) },
    { label: 'نوع هنرستان', value: data.schoolStageTypeLabel || '—' },
    { label: 'استان / منطقه', value: [data.province, data.region].filter(Boolean).join(' — ') || '—' },
    { label: 'مسئول / مدیر', value: data.managerName || '—' },
    { label: 'سال تحصیلی', value: toPersianDigits(data.academicYear) },
    { label: 'شیوه اجرای دوره', value: periodFa(data) },
    { label: 'محل اجرا', value: data.locationScopeFa || '—' },
    { label: 'پایه تحصیلی', value: gradeFa(data.grade) },
    { label: 'رشته', value: toPersianDigits(data.major) },
    { label: 'ساعت دوره', value: hours },
    { label: 'بازه اجرای برنامه', value: range },
    { label: 'تاریخ صدور', value: formatPersianDateTime(data.issuedAt) },
    ...(data.approvals || []).map((approval) => ({
      label: approval.stageLabelFa,
      value: approval.reviewerName
        ? `${approval.reviewerName}${approval.decidedAt ? ` · ${formatPersianDateTime(approval.decidedAt)}` : ''}`
        : '—',
    })),
  ];

  return (
    <Box
      id="internship-permit-certificate"
      className="internship-permit-print-sheet internship-permit-official-paper"
      dir="rtl"
      sx={{
        fontFamily,
        color: '#000',
        bgcolor: '#fff',
        border: '2px solid #000',
        maxWidth: 794,
        mx: 'auto',
        '@media print': { maxWidth: 'none', width: '100%', boxShadow: 'none' },
      }}
    >
      <Box className="internship-permit-paper-page" sx={{ p: { xs: 1, print: 0.5 }, py: { xs: 1, print: 0.25 } }}>
        <PermitHeaderBlock data={data} title={title} qrDataUrl={qrDataUrl} />

        <Typography
          className="internship-permit-intro"
          sx={{ fontSize: 8.5, lineHeight: 1.55, textAlign: 'justify', color: '#1e293b', mb: 0.75, px: 0.25 }}
        >
          بدین‌وسیله مجوز برگزاری دوره کارآموزی / کارورزی با مشخصات جدول زیر، پس از بررسی و تأیید کارشناس منطقه،
          استان و ستاد صادر می‌گردد. این مجوز جهت استناد اداری در برگزاری دوره معتبر است.
        </Typography>

        <table
          className="internship-permit-data-table"
          style={{ width: '100%', borderCollapse: 'collapse', fontFamily, tableLayout: 'fixed' }}
        >
          <thead>
            <tr>
              <th
                colSpan={2}
                style={{
                  border: cellBorder,
                  padding: '5px 8px',
                  fontSize: 9,
                  fontWeight: 900,
                  textAlign: 'center',
                  background: '#dbeafe',
                  color: '#0f172a',
                }}
              >
                مشخصات مجوز صادرشده
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td style={dataLabelStyle}>{row.label}</td>
                <td style={dataValueStyle}>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {showDescription ? (
          <Box sx={{ border: cellBorder, mt: 0.75 }}>
            <Typography
              sx={{
                px: 1,
                py: 0.4,
                bgcolor: '#eef6fb',
                fontSize: 8,
                fontWeight: 900,
                borderBottom: cellBorder,
              }}
            >
              توضیحات برنامه
            </Typography>
            <Typography sx={{ px: 1, py: 0.5, fontSize: 8.5, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
              {data.planDescription}
            </Typography>
          </Box>
        ) : null}

        <Box
          className="internship-permit-footer"
          sx={{
            mt: 1,
            pt: 0.75,
            borderTop: '1px dashed #64748b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          <Typography sx={{ fontSize: 7.5, color: '#475569', lineHeight: 1.4, flex: 1, minWidth: 180 }}>
            {INTERNSHIP_BINA_PLATFORM_TITLE_FA} — سند صادرشده الکترونیکی با QR اعتبارسنجی
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                border: '2px solid #166534',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#f0fdf4',
              }}
            >
              <Typography sx={{ fontSize: 16, color: '#166534', lineHeight: 1, fontWeight: 900 }}>✓</Typography>
            </Box>
            <Box>
              <Typography sx={{ fontSize: 9, fontWeight: 900, color: '#166534' }}>
                {data.approvals?.some((a) => a.stage === 'hq')
                  ? 'تأیید نهایی ستاد'
                  : data.approvals?.length
                    ? 'مجوز تأییدشده'
                    : 'تأیید نهایی'}
              </Typography>
              <Typography sx={{ fontSize: 7, color: '#64748b' }}>{formatPersianDateTime(data.issuedAt)}</Typography>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

export function usePermitQrDataUrl(qrPayload: string | undefined): string {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let alive = true;
    const text = String(qrPayload || '').trim();
    if (!text) {
      setUrl('');
      return;
    }
    (async () => {
      try {
        const mod = await import('qrcode');
        const dataUrl = await mod.toDataURL(text, { margin: 1, width: 160, errorCorrectionLevel: 'M' });
        if (alive) setUrl(String(dataUrl || ''));
      } catch {
        if (alive) setUrl('');
      }
    })();
    return () => {
      alive = false;
    };
  }, [qrPayload]);
  return url;
}
