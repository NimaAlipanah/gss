import { getMeduSidaConfig, resolveSidaUpstreamPath } from '../integrations/meduSida/config.js';
import { resolveInternshipAcademicYearKey } from './uproProfileMeta.js';

const SIDA_STUDENT_EDUCATION_DETAILS_PATH =
  '/services/sida/api/Qalam/GetStudentEducationDetails';

/** مدرسهٔ فیکسچر ماک سیدا — عکس واقعی ندارد. */
const SIDA_MOCK_SCHOOL_IDS = new Set(['95064410']);

export type SidaStudentIdentity = {
  birthDateJalali: string;
  birthYear: string;
  birthPlace: string;
  issuePlace: string;
  /** محل تولد؛ اگر خالی بود محل صدور شناسنامه — برای فیلد «صادره از» گواهی */
  certificatePlace: string;
  schoolId: string;
  studentId: string;
};

type EducationRow = Record<string, unknown>;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function digits(v: unknown): string {
  return str(v).replace(/\D/g, '');
}

/** تاریخ عددی سیدا (`13920925`) → `1392/09/25` */
export function formatSidaJalaliBirthDate(birthDate: unknown): string {
  const raw = digits(birthDate);
  if (raw.length !== 8) return '';
  const year = Number(raw.slice(0, 4));
  if (!Number.isFinite(year) || year < 1300 || year > 1600) return '';
  return `${raw.slice(0, 4)}/${raw.slice(4, 6)}/${raw.slice(6, 8)}`;
}

export function certificatePlaceFromSida(birthPlace: unknown, issuePlace: unknown): string {
  return str(birthPlace) || str(issuePlace);
}

function positiveId(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(Math.trunc(n));
}

function field(row: EducationRow, ...keys: string[]): unknown {
  for (const key of keys) {
    const value = row[key];
    if (value != null && str(value) !== '') return value;
  }
  return undefined;
}

export function mapSidaEducationIdentityRow(row: EducationRow): SidaStudentIdentity | null {
  const birthDateJalali = formatSidaJalaliBirthDate(
    field(row, 'birthDate', 'BirthDate', 'birthDateJalali'),
  );
  const birthPlace = str(field(row, 'birthPlace', 'BirthPlace'));
  const issuePlace = str(field(row, 'issuePlace', 'IssuePlace'));
  const schoolId = positiveId(field(row, 'schoolId', 'SchoolId'));
  const studentId = positiveId(field(row, 'studentId', 'StudentId'));
  if (!birthDateJalali && !birthPlace && !issuePlace && !schoolId) return null;
  return {
    birthDateJalali,
    birthYear: birthDateJalali.slice(0, 4),
    birthPlace,
    issuePlace,
    certificatePlace: certificatePlaceFromSida(birthPlace, issuePlace),
    schoolId: SIDA_MOCK_SCHOOL_IDS.has(schoolId) ? '' : schoolId,
    studentId,
  };
}

function rowScore(row: SidaStudentIdentity, year: number): number {
  let score = year;
  if (row.birthDateJalali) score += 10_000;
  if (row.certificatePlace) score += 1_000;
  if (row.schoolId) score += 100;
  return score;
}

export function candidateSidaAcademicYears(...hints: unknown[]): number[] {
  const current = Number(digits(resolveInternshipAcademicYearKey()).slice(0, 4)) || 1404;
  const years: number[] = [];
  const push = (year: number) => {
    if (!Number.isFinite(year) || year < 1300 || year > 1600) return;
    if (!years.includes(year)) years.push(year);
  };
  for (const hint of hints) {
    const match = digits(hint).match(/(\d{4})/);
    if (match) push(Number(match[1]));
  }
  push(current);
  push(current - 1);
  push(current - 2);
  return years;
}

function nationalCodeToSidaNumber(nationalCode: string): number | null {
  const raw = digits(nationalCode);
  if (raw.length < 8 || raw.length > 10) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

async function fetchEducationRows(nationalCode: string, timeYearTypeId: number): Promise<EducationRow[]> {
  const sidaNationalCode = nationalCodeToSidaNumber(nationalCode);
  if (!sidaNationalCode) return [];
  const cfg = getMeduSidaConfig();
  const path = resolveSidaUpstreamPath(SIDA_STUDENT_EDUCATION_DETAILS_PATH, cfg.baseUrl);
  const url = `${cfg.baseUrl}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: '*/*',
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
    body: JSON.stringify({
      NationalCode: sidaNationalCode,
      timeYearTypeId,
      timeDoreTypeId: 1,
    }),
    signal: AbortSignal.timeout(cfg.requestTimeoutMs),
  });
  if (!res.ok) return [];
  const json = (await res.json().catch(() => ({}))) as { data?: unknown; resultCode?: unknown };
  if (json.resultCode != null && Number(json.resultCode) !== 0 && !Array.isArray(json.data)) return [];
  return Array.isArray(json.data) ? (json.data as EducationRow[]) : [];
}

/**
 * هویت گواهی از GetStudentEducationDetails — همان منبع پیش‌ثبت‌نام:
 * تاریخ تولد، محل تولد، محل صدور، و schoolId عکس سیدا.
 */
export async function fetchSidaStudentIdentity(
  nationalCode: string,
  ...yearHints: unknown[]
): Promise<SidaStudentIdentity | null> {
  const nat = digits(nationalCode);
  if (nat.length < 8 || nat.length > 10) return null;
  const years = candidateSidaAcademicYears(...yearHints);
  const batches = await Promise.all(
    years.map(async (year) => {
      try {
        const rows = await fetchEducationRows(nat, year);
        return rows
          .map(mapSidaEducationIdentityRow)
          .filter((row): row is SidaStudentIdentity => Boolean(row))
          .map((row) => ({ row, year }));
      } catch {
        return [];
      }
    }),
  );
  const flat = batches.flat();
  if (!flat.length) return null;
  flat.sort((a, b) => rowScore(b.row, b.year) - rowScore(a.row, a.year));
  return flat[0]!.row;
}
