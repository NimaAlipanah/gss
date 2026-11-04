/** پارس meta[academicYear] در upro.person_organ_profiles — grade/major/stage ممکن است scalar یا array باشند. */

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function resolveInternshipAcademicYearKey(): string {
  return str(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR || '1404') || '1404';
}

export function parseScalarMetaNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (Array.isArray(raw) && raw.length > 0) {
    const v = Number(raw[0]);
    return Number.isFinite(v) ? v : null;
  }
  const n = Number.parseInt(str(raw), 10);
  return Number.isFinite(n) ? n : null;
}

export function parseScalarMetaString(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  if (Array.isArray(raw) && raw.length > 0) {
    const v = str(raw[0]);
    return v || null;
  }
  return null;
}

export type ParsedStudentProfileMeta = {
  grade: number | null;
  majorCode: string;
  stage: number | null;
};

function yearMetaBlock(
  meta: Record<string, unknown> | null | undefined,
  academicYearKey: string,
): Record<string, unknown> | null {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return null;
  const yearBlock = meta[academicYearKey];
  if (!yearBlock || typeof yearBlock !== 'object' || Array.isArray(yearBlock)) return null;
  return yearBlock as Record<string, unknown>;
}

/**
 * meta[سال].status === 1 — هم‌تراز کوئری:
 * meta->'1404'->>'status' = '1'
 */
export function isInternshipYearMetaStatusActive(
  meta: Record<string, unknown> | null | undefined,
  academicYearKey = resolveInternshipAcademicYearKey(),
): boolean {
  const block = yearMetaBlock(meta, academicYearKey);
  if (!block) return false;
  const raw = block.status;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw === 1;
  if (Array.isArray(raw) && raw.length > 0) {
    const v = Number(raw[0]);
    return Number.isFinite(v) && v === 1;
  }
  const s = str(raw);
  return s === '1' || s.toLowerCase() === 'true';
}

export function parseStudentProfileMeta(
  meta: Record<string, unknown> | null | undefined,
  academicYearKey = resolveInternshipAcademicYearKey(),
): ParsedStudentProfileMeta {
  const empty: ParsedStudentProfileMeta = { grade: null, majorCode: '', stage: null };
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return empty;

  const yearBlock = yearMetaBlock(meta, academicYearKey);
  if (yearBlock) {
    const majorCode =
      parseScalarMetaString(yearBlock.major) ||
      parseScalarMetaString(yearBlock.majorTitle) ||
      '';
    return {
      grade: parseScalarMetaNumber(yearBlock.grade),
      majorCode,
      stage: parseScalarMetaNumber(yearBlock.stage),
    };
  }

  const majorCode =
    parseScalarMetaString(meta.major) || parseScalarMetaString(meta.majorTitle) || '';
  return {
    grade: parseScalarMetaNumber(meta.grade),
    majorCode,
    stage: parseScalarMetaNumber(meta.stage),
  };
}

/**
 * واجدشرایطی فهرست هنرجو: سال جاری فعال + پایه ۱۱/۱۲.
 * خارج از این‌ها وارد roster نمی‌شوند.
 */
export function isInternshipRosterEligibleUproMeta(
  meta: Record<string, unknown> | null | undefined,
  academicYearKey = resolveInternshipAcademicYearKey(),
  isPermitGrade: (gradeKey: string) => boolean,
): boolean {
  if (!isInternshipYearMetaStatusActive(meta, academicYearKey)) return false;
  const parsed = parseStudentProfileMeta(meta, academicYearKey);
  return isPermitGrade(str(parsed.grade));
}
