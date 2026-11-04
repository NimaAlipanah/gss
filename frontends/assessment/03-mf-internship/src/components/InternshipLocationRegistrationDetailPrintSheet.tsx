import { Box, Typography } from '@mui/material';
import type { CSSProperties } from 'react';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';
import { toPersianDigits } from '../utils/persianDigits';
import { PERMIT_PRINT_LOGO_SRC } from './InternshipPermitPrintSheet';

export type LocationRegistrationDetailPrintSection = {
  title: string;
  rows: Array<{ label: string; value: string }>;
};

export type LocationRegistrationDetailPrintData = {
  title: string;
  subtitle?: string;
  studentName: string;
  statusFa: string;
  school: string;
  province: string;
  region: string;
  sections: LocationRegistrationDetailPrintSection[];
};

const cellBorder = '1px solid #1a1a1a';
const fontFamily = '"Vazirmatn", "B Nazanin", "Tahoma", sans-serif';
const HEADER_SIDE_COL = '26%';
const HEADER_CENTER_COL = '48%';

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

const sectionHeaderStyle: CSSProperties = {
  border: cellBorder,
  padding: '5px 8px',
  fontSize: 9,
  fontWeight: 900,
  background: '#dbeafe',
  color: '#0f172a',
  textAlign: 'center',
};

export function InternshipLocationRegistrationDetailPrintSheet({
  data,
}: {
  data: LocationRegistrationDetailPrintData;
}) {
  const territoryLine = [data.province, data.region].filter(Boolean).join(' — ');
  const schoolLine = data.school ? `هنرستان ${data.school}` : '';

  return (
    <Box id="internship-location-detail-certificate" sx={{ bgcolor: '#fff', p: 1.5, fontFamily }}>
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
              <Typography sx={{ fontSize: 8, fontWeight: 900 }}>وزارت آموزش و پرورش</Typography>
              <Typography sx={{ fontSize: 7.5, fontWeight: 700, color: '#334155' }}>
                {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
              </Typography>
            </td>
            <td style={{ border: cellBorder, textAlign: 'center', verticalAlign: 'middle' }}>
              <Typography sx={{ fontSize: 13, fontWeight: 900, color: '#0d1b2a' }}>
                {data.title || 'فرم ثبت محل کارورزی / کارآموزی'}
              </Typography>
              {data.subtitle ? (
                <Typography sx={{ fontSize: 8, fontWeight: 700, color: '#475569', mt: 0.5 }}>{data.subtitle}</Typography>
              ) : null}
              {schoolLine ? (
                <Typography sx={{ fontSize: 8.5, fontWeight: 800, color: '#1565c0', mt: 0.5 }}>{schoolLine}</Typography>
              ) : null}
              {territoryLine ? (
                <Typography sx={{ fontSize: 8, fontWeight: 700, color: '#475569' }}>{territoryLine}</Typography>
              ) : null}
            </td>
            <td style={{ border: cellBorder, textAlign: 'center', verticalAlign: 'middle' }}>
              <Typography sx={{ fontSize: 7, fontWeight: 800 }}>وضعیت</Typography>
              <Typography sx={{ fontSize: 8.5, fontWeight: 900, color: '#1565c0', mt: 0.5 }}>
                {data.statusFa || '—'}
              </Typography>
              {data.studentName ? (
                <Typography sx={{ fontSize: 7.5, fontWeight: 700, color: '#334155', mt: 0.75 }}>
                  {data.studentName}
                </Typography>
              ) : null}
            </td>
          </tr>
        </tbody>
      </table>

      <Typography sx={{ fontSize: 8, fontWeight: 600, color: '#475569', my: 0.75, lineHeight: 1.5 }}>
        این برگه خلاصهٔ اطلاعات ثبت‌شده محل کارورزی / کارآموزی است و برای استفاده اداری صادر شده است.
      </Typography>

      {data.sections.map((section) => (
        <table
          key={section.title}
          style={{ width: '100%', borderCollapse: 'collapse', fontFamily, marginTop: 6, marginBottom: 4 }}
        >
          <tbody>
            <tr>
              <td colSpan={4} style={sectionHeaderStyle}>
                {section.title}
              </td>
            </tr>
            {section.rows.map((row) => (
              <tr key={`${section.title}-${row.label}`}>
                <td style={dataLabelStyle}>{row.label}</td>
                <td colSpan={3} style={dataValueStyle}>
                  {row.value ? toPersianDigits(row.value) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </Box>
  );
}

export function LocationRegistrationDetailPrintPreviewBody({
  data,
}: {
  data: LocationRegistrationDetailPrintData;
}) {
  return <InternshipLocationRegistrationDetailPrintSheet data={data} />;
}
