import type { StudentCertificatePrintData } from '../api/studentCertificates';
import { formatPersianDateTime, toPersianDigits } from './persianDigits';

const ONES_FA = [
  'صفر', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده',
  'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده',
] as const;
const TENS_FA = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'] as const;

function integerToPersianWords(value: number): string {
  const n = Math.trunc(Math.abs(value));
  if (n < 20) return ONES_FA[n] ?? String(n);
  if (n < 100) {
    const tens = TENS_FA[Math.trunc(n / 10)] ?? '';
    const ones = n % 10;
    return ones ? `${tens} و ${ONES_FA[ones]}` : tens;
  }
  return String(n);
}

export function formatCertificateScoreWords(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(Number(score))) return '';
  const n = Number(score);
  const int = Math.trunc(n);
  const frac = Math.round((n - int) * 10);
  if (frac === 0) return integerToPersianWords(int);
  return `${integerToPersianWords(int)} و ${integerToPersianWords(frac)} دهم`;
}

function formatJalaliDateOnly(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(raw)) return toPersianDigits(raw);
  const formatted = formatPersianDateTime(raw);
  return formatted.split('،')[0]?.trim() || formatted;
}

function padJalaliPart(part: string): string {
  const digits = part.replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch))).trim();
  if (!digits) return '';
  if (digits.length >= 2) return toPersianDigits(digits);
  return toPersianDigits(digits.padStart(2, '0'));
}

/** ترتیب شمسی: سال / ماه / روز */
function splitJalaliDateParts(value: string | null | undefined): { y: string; m: string; d: string } {
  const display = formatJalaliDateOnly(value);
  const parts = display.replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch))).split('/');
  return {
    y: parts[0] ? toPersianDigits(parts[0]) : '',
    m: parts[1] ? padJalaliPart(parts[1]) : '',
    d: parts[2] ? padJalaliPart(parts[2]) : '',
  };
}

function gradeYearFa(grade: string | null | undefined): string {
  const g = String(grade ?? '').trim();
  if (g === '11') return 'یازدهم';
  if (g === '12') return 'دوازدهم';
  return g ? toPersianDigits(g) : '';
}

function val(v: string | null | undefined): string {
  const s = String(v ?? '').trim();
  if (!s || s === '—' || s === '-') return '';
  return s;
}

/** برای overlay روی خط‌چین — بدون تکرار «اداره کل…» */
function shortTerritoryLabel(raw: string): string {
  let v = val(raw);
  if (!v) return '';
  const prefixes = [
    'اداره کل آموزش و پرورش استان',
    'اداره کل آموزش و پرورش شهر',
    'اداره کل آموزش و پرورش',
    'اداره آموزش و پرورش',
  ];
  for (const prefix of prefixes) {
    if (v.startsWith(prefix)) {
      v = v.slice(prefix.length).trim();
    }
  }
  return v || val(raw);
}

/** فیلدهای مجزا — هر کدام روی خط‌چین قالب کشوری */
export type NationalCertificateFields = {
  certNumber: string;
  dateParts: { y: string; m: string; d: string };
  province: string;
  region: string;
  studentName: string;
  fatherName: string;
  nationalId: string;
  idIssuePlace: string;
  birthDate: string;
  gradeYear: string;
  major: string;
  majorBranch: string;
  school: string;
  regionName: string;
  internshipStartDate: string;
  courseHours: string;
  internshipLocation: string;
  scoreNum: string;
  scoreWords: string;
  managerName: string;
};

export function buildNationalCertificateFields(data: StudentCertificatePrintData): NationalCertificateFields {
  const ext = data as StudentCertificatePrintData & {
    majorBranch?: string;
    courseHours?: string;
    internshipStartDate?: string;
    internshipLocation?: string;
    idIssuePlace?: string;
  };

  const scoreNum =
    data.finalScore != null && Number.isFinite(Number(data.finalScore))
      ? toPersianDigits(Number(data.finalScore).toFixed(1).replace(/\.0$/, ''))
      : '';

  return {
    certNumber: toPersianDigits(data.certificateNumber),
    dateParts: splitJalaliDateParts(data.issuedAt),
    province: shortTerritoryLabel(data.province),
    region: shortTerritoryLabel(data.region),
    studentName: val(data.studentName),
    fatherName: val(data.fatherName),
    nationalId: toPersianDigits(val(data.nationalId)),
    idIssuePlace: val(ext.idIssuePlace),
    birthDate: toPersianDigits(val(data.birthDate)),
    gradeYear: gradeYearFa(data.grade) || val(data.gradeFa),
    major: val(data.major),
    majorBranch: val(ext.majorBranch) || val(data.courseTitle) || val(data.major),
    school: val(data.school),
    regionName: shortTerritoryLabel(data.region),
    internshipStartDate:
      formatJalaliDateOnly(ext.internshipStartDate) || toPersianDigits(val(ext.internshipStartDate)),
    courseHours: toPersianDigits(val(ext.courseHours)),
    internshipLocation: val(ext.internshipLocation),
    scoreNum,
    scoreWords: formatCertificateScoreWords(data.finalScore),
    managerName: val(data.managerName),
  };
}
