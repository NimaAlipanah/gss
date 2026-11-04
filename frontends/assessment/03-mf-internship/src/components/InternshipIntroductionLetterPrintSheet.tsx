import { Box, Typography } from '@mui/material';
import type { CSSProperties } from 'react';
import type { IntroductionLetterPrintData } from '../api/internship';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';
import { formatPersianDateOnly, formatPersianDateTime, toPersianDigits } from '../utils/persianDigits';
import { PERMIT_PRINT_LOGO_SRC } from './InternshipPermitPrintSheet';

const fontFamily = '"Vazirmatn", "B Nazanin", "Tahoma", sans-serif';
const border = '1px solid #cbd5e1';
const blue = '#1565c0';

const labelCell: CSSProperties = {
  border,
  padding: '6px 8px',
  fontSize: 9,
  fontWeight: 700,
  color: '#475569',
  background: '#f8fafc',
  width: '28%',
  verticalAlign: 'middle',
};

const valueCell: CSSProperties = {
  border,
  padding: '6px 8px',
  fontSize: 9.5,
  fontWeight: 600,
  color: '#0f172a',
  verticalAlign: 'middle',
};

function gradeFa(grade: string): string {
  const g = String(grade || '').trim();
  if (g === '11') return 'یازدهم';
  if (g === '12') return 'دوازدهم';
  if (g === '10') return 'دهم';
  return g ? toPersianDigits(g) : '—';
}

function fmtDate(value: string): string {
  if (!value) return '—';
  const d = formatPersianDateOnly(value);
  return d || formatPersianDateTime(value).split('،')[0] || '—';
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'stretch', gap: 1, mb: 0.75, mt: 1.25 }}>
      <Box sx={{ width: 4, borderRadius: 1, bgcolor: blue, flexShrink: 0 }} />
      <Typography sx={{ fontSize: 10.5, fontWeight: 900, color: blue }}>{children}</Typography>
    </Box>
  );
}

function InfoTable({ rows }: { rows: Array<[string, string, string?, string?]> }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily, marginBottom: 4 }}>
      <tbody>
        {rows.map(([l1, v1, l2, v2]) => (
          <tr key={`${l1}-${l2 || ''}`}>
            <td style={labelCell}>{l1}</td>
            <td style={valueCell}>{toPersianDigits(v1) || '—'}</td>
            {l2 ? (
              <>
                <td style={labelCell}>{l2}</td>
                <td style={valueCell}>{toPersianDigits(v2 || '') || '—'}</td>
              </>
            ) : (
              <td colSpan={3} style={valueCell}>
                {toPersianDigits(v1) || '—'}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SignatureBox({ title, name }: { title: string; name: string }) {
  return (
    <Box
      sx={{
        border: '1px solid #cbd5e1',
        borderRadius: 1.5,
        p: 1.25,
        minHeight: 88,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        bgcolor: '#fff',
      }}
    >
      <Typography sx={{ fontSize: 9, fontWeight: 800, color: '#334155', textAlign: 'center' }}>{title}</Typography>
      <Typography sx={{ fontSize: 9, fontWeight: 700, color: '#0f172a', textAlign: 'center' }}>{name || '—'}</Typography>
      <Box
        sx={{
          borderTop: '1px dashed #94a3b8',
          pt: 0.75,
          mt: 0.5,
          minHeight: 28,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography sx={{ fontSize: 7.5, color: '#94a3b8' }}>مهر و امضا</Typography>
      </Box>
    </Box>
  );
}

export function InternshipIntroductionLetterPrintSheet({ data }: { data: IntroductionLetterPrintData }) {
  const hoursLabel = data.courseHours ? `${toPersianDigits(data.courseHours)} ساعت` : '—';
  const bodyStudent = [
    data.studentFullName,
    data.studentFatherName && data.studentFatherName !== '—' ? `فرزند ${data.studentFatherName}` : '',
    data.nationalId ? `به شماره ملی ${toPersianDigits(data.nationalId)}` : '',
    data.studentNumber && data.studentNumber !== '—'
      ? `و شماره دانش‌آموزی ${toPersianDigits(data.studentNumber)}`
      : '',
    data.grade ? `، پایه ${gradeFa(data.grade)}` : '',
    data.major ? `، رشته ${toPersianDigits(data.major)}` : '',
    data.majorBranch ? `، شاخه ${toPersianDigits(data.majorBranch)}` : '',
    data.schoolName ? `، هنرستان ${data.schoolName}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Box id="internship-introduction-letter" sx={{ bgcolor: '#fff', p: 2, fontFamily, color: '#0f172a' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
        <tbody>
          <tr>
            <td style={{ width: '22%', verticalAlign: 'top', fontSize: 9 }}>
              <div>شماره: {toPersianDigits(data.letterNumber)}</div>
              <div style={{ marginTop: 4 }}>تاریخ: {fmtDate(data.letterDate || data.issuedAt)}</div>
            </td>
            <td style={{ width: '56%', textAlign: 'center', verticalAlign: 'top' }}>
              <Typography sx={{ fontSize: 9, fontWeight: 800 }}>وزارت آموزش و پرورش</Typography>
              <Typography sx={{ fontSize: 8.5, fontWeight: 700, color: '#475569' }}>
                سازمان آموزش فنی و حرفه‌ای
              </Typography>
              <Typography sx={{ fontSize: 8, fontWeight: 600, color: '#64748b', mb: 0.5 }}>
                {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
              </Typography>
              <Typography
                sx={{
                  fontSize: 16,
                  fontWeight: 900,
                  color: blue,
                  borderBottom: `2px solid ${blue}`,
                  display: 'inline-block',
                  pb: 0.25,
                  px: 1,
                }}
              >
                معرفینامه کارآموزی
              </Typography>
            </td>
            <td style={{ width: '22%', textAlign: 'center', verticalAlign: 'top' }}>
              <Box component="img" src={PERMIT_PRINT_LOGO_SRC} alt="" sx={{ width: 56, mx: 'auto', display: 'block' }} />
            </td>
          </tr>
        </tbody>
      </table>

      <Typography sx={{ fontSize: 10, fontWeight: 800, mb: 0.5 }}>
        {data.addresseeHonorific} {data.addresseeName}
      </Typography>
      <Typography sx={{ fontSize: 9.5, fontWeight: 700, color: '#334155', mb: 1 }}>
        {data.addresseeOrgName ? `مدیر محترم ${data.addresseeOrgName}` : 'مدیر محترم محل کارآموزی'}
      </Typography>

      <Typography sx={{ fontSize: 9.5, lineHeight: 2, textAlign: 'justify', mb: 1 }}>
        با سلام و احترام،
      </Typography>
      <Typography sx={{ fontSize: 9.5, lineHeight: 2.1, textAlign: 'justify', mb: 1.5 }}>
        بدین‌وسیله {bodyStudent || 'هنرجوی معرفی‌شده'} به مدت {hoursLabel}
        {data.internshipStartDate || data.internshipEndDate
          ? `، از تاریخ ${fmtDate(data.internshipStartDate)} لغایت ${fmtDate(data.internshipEndDate)}`
          : ''}{' '}
        جهت گذراندن دوره کارآموزی / کارورزی به محل کارآموزی شما معرفی می‌گردد. خواهشمند است پذیرش
        هنرجو و همکاری لازم در پایان دوره برای تکمیل فرم ارزیابی مورد تأیید قرار گیرد.
      </Typography>

      <SectionTitle>مشخصات هنرجو</SectionTitle>
      <InfoTable
        rows={[
          ['نام و نام خانوادگی', data.studentFullName, 'کد ملی', data.nationalId || '—'],
          ['شماره دانش‌آموزی', data.studentNumber || '—', 'پایه تحصیلی', gradeFa(data.grade)],
          ['رشته تحصیلی', data.major || '—', 'شاخه', data.majorBranch || '—'],
          ['نام هنرستان', data.schoolName || '—'],
        ]}
      />

      <SectionTitle>مشخصات محل کارآموزی</SectionTitle>
      <InfoTable
        rows={[
          ['نام شرکت / کارگاه', data.orgName || '—'],
          ['آدرس', data.orgAddress || '—'],
          ['تاریخ شروع', fmtDate(data.internshipStartDate), 'تاریخ پایان', fmtDate(data.internshipEndDate)],
          ['مدت دوره', hoursLabel],
        ]}
      />

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 1.25,
          mt: 2,
        }}
      >
        <SignatureBox title="مدیر هنرستان" name={data.schoolManagerName} />
        <SignatureBox title={data.regionExpertLabel} name="" />
        <SignatureBox title="تأیید مدیر محل کارآموزی" name={data.workplaceManagerName} />
      </Box>

      <Typography sx={{ fontSize: 7.5, color: '#64748b', mt: 2, lineHeight: 1.8, textAlign: 'center' }}>
        این معرفینامه پس از تأیید مدیر هنرستان، از طریق سامانه کارآموزی / کارورزی صادر شده است.
      </Typography>
      <Typography sx={{ fontSize: 8, fontWeight: 800, color: '#475569', textAlign: 'center', mt: 0.5 }}>
        کد رهگیری: {toPersianDigits(data.trackingCode)}
      </Typography>
    </Box>
  );
}

export function IntroductionLetterPrintPreviewBody({ data }: { data: IntroductionLetterPrintData }) {
  return <InternshipIntroductionLetterPrintSheet data={data} />;
}
