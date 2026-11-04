/**
 * تعریف واحد «استعلام شاهد موفق» برای ویزارد و finalize.
 * برچسب UI «یافت شد» (findings) معیار گیت نیست.
 */

export const SHAHED_HOUSEHOLD_INQUIRY_ROLES = ['student', 'father', 'mother'] as const;

export type ShahedHouseholdInquiryRole = (typeof SHAHED_HOUSEHOLD_INQUIRY_ROLES)[number];

export type ShahedHouseholdInquirySubjectLike = {
  role?: string;
  outcome?: unknown;
  skipped?: boolean;
};

export function isShahedHouseholdSubjectSuccessful(
  subject: ShahedHouseholdInquirySubjectLike | null | undefined,
): boolean {
  if (!subject) return false;
  const outcome = String(subject.outcome ?? '')
    .trim()
    .toUpperCase();
  if (subject.skipped === true || outcome === 'SKIPPED') return false;
  return outcome === 'SUCCESS';
}

export function householdInquirySubjectsAllSucceeded(
  subjects: ShahedHouseholdInquirySubjectLike[] | null | undefined,
): boolean {
  const list = Array.isArray(subjects) ? subjects : [];
  return SHAHED_HOUSEHOLD_INQUIRY_ROLES.every((role) => {
    const s = list.find((x) => String(x.role ?? '').trim() === role);
    return isShahedHouseholdSubjectSuccessful(s);
  });
}

function readShahedBundleSubjects(
  formData: Record<string, unknown>,
): ShahedHouseholdInquirySubjectLike[] {
  const bundleRaw = formData.shahedInquiryBundle;
  if (!bundleRaw || typeof bundleRaw !== 'object' || Array.isArray(bundleRaw)) return [];
  const subjects = (bundleRaw as { subjects?: unknown }).subjects;
  return Array.isArray(subjects) ? (subjects as ShahedHouseholdInquirySubjectLike[]) : [];
}

/**
 * استعلام خانوار برای معافیت خوداظهاری / ادامهٔ ویزارد:
 * - `shahedInquiryStatus === SUCCESS`
 * - و bundle با هر سه نقش student/father/mother همگی SUCCESS
 */
export function isShahedInquirySuccessfulForFinalize(formData: Record<string, unknown>): boolean {
  const st = String(formData.shahedInquiryStatus ?? '')
    .trim()
    .toUpperCase();
  if (st !== 'SUCCESS') return false;
  const subjects = readShahedBundleSubjects(formData);
  if (!subjects.length) return false;
  return householdInquirySubjectsAllSucceeded(subjects);
}

/** منبع ردیف امتیاز — INQUIRY از استعلام؛ بقیه دستی محسوب می‌شود */
export function isShahedScoringRowFromInquiry(row: { source?: unknown } | null | undefined): boolean {
  return String(row?.source ?? '')
    .trim()
    .toUpperCase() === 'INQUIRY';
}
