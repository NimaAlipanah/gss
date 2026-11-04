import { useEffect, useState, type CSSProperties } from 'react';
import { Box, Typography } from '@mui/material';
import type { LocationApprovalPrintData } from '../api/internship';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';
import { formatPersianDateTime, toPersianDigits } from '../utils/persianDigits';
import { PERMIT_PRINT_LOGO_SRC, usePermitQrDataUrl } from './InternshipPermitPrintSheet';

const cellBorder = '1px solid #1a1a1a';
const fontFamily = '"Vazirmatn", "B Nazanin", "Tahoma", sans-serif';
const HEADER_SIDE_COL = '26%';
const HEADER_CENTER_COL = '48%';

const printTextStyle: CSSProperties = {
  fontFamily,
  fontSynthesis: 'none',
  WebkitFontSmoothing: 'antialiased',
};

const dataLabelStyle: CSSProperties = {
  ...printTextStyle,
  border: cellBorder,
  padding: '4px 6px',
  fontSize: 8.5,
  fontWeight: 600,
  background: '#eef6fb',
  color: '#1e293b',
  width: '24%',
  whiteSpace: 'nowrap',
  verticalAlign: 'middle',
};

const dataValueStyle: CSSProperties = {
  ...printTextStyle,
  border: cellBorder,
  padding: '4px 8px',
  fontSize: 9,
  fontWeight: 500,
  color: '#0f172a',
  verticalAlign: 'middle',
};

function gradeFa(grade: string): string {
  const g = String(grade || '').trim();
  if (g === '11') return 'پایه یازدهم';
  if (g === '12') return 'پایه دوازدهم';
  return g ? `پایه ${toPersianDigits(g)}` : '—';
}

function approvalCodeFa(code: string): string {
  const raw = String(code || '').trim();
  if (!raw) return '—';
  return raw.replace(/\d/g, (digit) => toPersianDigits(digit));
}

export function InternshipLocationApprovalPrintSheet({
  data,
  qrDataUrl,
}: {
  data: LocationApprovalPrintData;
  qrDataUrl: string;
}) {
  const territoryLine = [data.province, data.region].filter(Boolean).join(' — ');
  const schoolLine = data.school ? `هنرستان ${data.school}` : '';

  return (
    <Box id="internship-location-certificate" sx={{ bgcolor: '#fff', p: 1.5, ...printTextStyle }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', border: cellBorder, tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: HEADER_SIDE_COL }} />
          <col style={{ width: HEADER_CENTER_COL }} />
          <col style={{ width: HEADER_SIDE_COL }} />
        </colgroup>
        <tbody>
          <tr>
            <td style={{ border: cellBorder, textAlign: 'center', verticalAlign: 'middle' }}>
              <Box component="img" src={PERMIT_PRINT_LOGO_SRC} alt="" sx={{ width: 68, mx: 'auto', display: 'block' }} />
              <Typography sx={{ fontSize: 8, fontWeight: 600, ...printTextStyle }}>وزارت آموزش و پرورش</Typography>
              <Typography sx={{ fontSize: 7.5, fontWeight: 500, color: '#334155', ...printTextStyle }}>
                {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
              </Typography>
            </td>
            <td style={{ border: cellBorder, textAlign: 'center', verticalAlign: 'middle' }}>
              <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#0d1b2a', ...printTextStyle }}>
                رسید تایید محل کارورزی / کارآموزی
              </Typography>
              {schoolLine ? (
                <Typography sx={{ fontSize: 8.5, fontWeight: 600, color: '#1565c0', mt: 0.5, ...printTextStyle }}>
                  {schoolLine}
                </Typography>
              ) : null}
              {territoryLine ? (
                <Typography sx={{ fontSize: 8, fontWeight: 500, color: '#475569', ...printTextStyle }}>
                  {territoryLine}
                </Typography>
              ) : null}
            </td>
            <td style={{ border: cellBorder, textAlign: 'center', verticalAlign: 'middle' }}>
              {qrDataUrl ? (
                <Box
                  component="img"
                  src={qrDataUrl}
                  alt="بارکد استعلام"
                  sx={{ width: 72, height: 72, mx: 'auto', display: 'block' }}
                />
              ) : null}
              <Typography sx={{ fontSize: 7, fontWeight: 600, mt: 0.5, ...printTextStyle }}>کد استعلام</Typography>
              <Typography sx={{ fontSize: 8, fontWeight: 600, letterSpacing: 0.2, ...printTextStyle }}>
                {approvalCodeFa(data.approvalCode)}
              </Typography>
            </td>
          </tr>
        </tbody>
      </table>

      <Typography sx={{ fontSize: 8, fontWeight: 500, color: '#475569', my: 0.75, lineHeight: 1.5, ...printTextStyle }}>
        این رسید پس از بررسی و تایید مدیر هنرستان صادر شده و برای استفاده اداری معتبر است.
      </Typography>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 4, ...printTextStyle }}>
        <tbody>
          <tr>
            <td colSpan={4} style={{ ...dataLabelStyle, background: '#dbeafe', textAlign: 'center' }}>
              مشخصات تایید محل کارورزی
            </td>
          </tr>
          {[
            ['نام هنرجو', data.studentName],
            ['کد ملی', toPersianDigits(data.nationalId) || '—'],
            ['نام مدرسه', data.school],
            ['کد مدرسه', toPersianDigits(data.schoolLocalId) || '—'],
            ['استان / منطقه', territoryLine || '—'],
            ['پایه تحصیلی', gradeFa(data.grade)],
            ['رشته', data.major || '—'],
            ['ساعت دوره', data.courseHours ? `${toPersianDigits(data.courseHours)} ساعت` : '—'],
            ['نام محل کارورزی', data.orgName],
            ['مدل تأیید محل', data.approvalModeFa || '—'],
            ['نوع ارگان', data.orgTypeFa],
            ['زمینه کاری', data.activityField || '—'],
            ['آدرس محل', data.orgAddress || '—'],
            ['سرپرست کارگاه', data.supervisorName],
            ['سمت کارشناس', data.supervisorRole || '—'],
            ['مدیر تأییدکننده', data.managerName || '—'],
            ['وضعیت', data.statusFa || 'تایید شده'],
            ['تاریخ تایید', formatPersianDateTime(data.managerDecisionAt || data.issuedAt)],
            ['تاریخ صدور رسید', formatPersianDateTime(data.issuedAt)],
          ].map(([label, value]) => (
            <tr key={String(label)}>
              <td style={dataLabelStyle}>{label}</td>
              <td colSpan={3} style={dataValueStyle}>
                {value || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  );
}

export function LocationPrintPreviewBody({ data }: { data: LocationApprovalPrintData }) {
  const qrDataUrl = usePermitQrDataUrl(data.qrPayload);
  return <InternshipLocationApprovalPrintSheet data={data} qrDataUrl={qrDataUrl} />;
}
