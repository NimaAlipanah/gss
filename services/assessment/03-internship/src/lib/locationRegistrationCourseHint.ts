/**
 * periodType / locationScope برای ثبت محل — معمولاً در مجوز دوره (permit) است؛ جنسیت مشمولین مجوز جدا از جنسیت هنرجو.
 */
import { query } from '../db/index.js';

export type LocationCourseHint = {
  periodType: string;
  locationScope: string;
  studentGender: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeGradeKey(grade: unknown): string {
  const g = str(grade);
  if (g === 'ده' || g === 'دهم') return '10';
  if (g === 'یازده' || g === 'یازدهم') return '11';
  if (g === 'دوازده' || g === 'دوازدهم') return '12';
  return g;
}

export async function fetchLocationCourseHint(input: {
  schoolOrgPath: string;
  major: string;
  grade: string;
  school?: string;
  province?: string;
  region?: string;
}): Promise<LocationCourseHint | null> {
  const schoolOrgPath = str(input.schoolOrgPath);
  const major = str(input.major);
  const grade = normalizeGradeKey(input.grade);
  if (!schoolOrgPath || !major || !grade) return null;

  const permit = await query<{
    hint_period: string | null;
    hint_location: string | null;
    hint_gender: string | null;
  }>(
    `SELECT
       COALESCE(NULLIF(BTRIM(period_type), ''), NULLIF(BTRIM(form_data->>'periodType'), '')) AS hint_period,
       COALESCE(NULLIF(BTRIM(location_scope), ''), NULLIF(BTRIM(form_data->>'locationScope'), '')) AS hint_location,
       NULLIF(BTRIM(COALESCE(form_data->>'studentGender', form_data->>'gender', '')), '') AS hint_gender
     FROM internship.permit_requests pr
     WHERE BTRIM(COALESCE(form_data->>'schoolOrgPath', '')) = $1
       AND BTRIM(COALESCE(form_data->>'major', '')) = $2
       AND BTRIM(COALESCE(form_data->>'grade', '')) = $3
     ORDER BY
       CASE
         WHEN tracking_code IS NOT NULL OR issued_at IS NOT NULL THEN 0
         WHEN submitted_at IS NOT NULL THEN 1
         ELSE 2
       END,
       updated_at DESC NULLS LAST
     LIMIT 1`,
    [schoolOrgPath, major, grade],
  );

  const fromPermit = permit.rows[0];
  if (fromPermit && (fromPermit.hint_period || fromPermit.hint_location || fromPermit.hint_gender)) {
    return {
      periodType: str(fromPermit.hint_period),
      locationScope: str(fromPermit.hint_location),
      studentGender: str(fromPermit.hint_gender),
    };
  }

  const school = str(input.school);
  const province = str(input.province);
  const region = str(input.region);

  const timing = await query<{
    hint_period: string | null;
    hint_location: string | null;
    hint_gender: string | null;
  }>(
    `SELECT
       NULLIF(BTRIM(elem->>'periodType'), '') AS hint_period,
       NULLIF(BTRIM(elem->>'locationScope'), '') AS hint_location,
       NULLIF(BTRIM(COALESCE(elem->>'studentGender', elem->>'gender', '')), '') AS hint_gender
     FROM internship.timing_permission_cases tpc
     CROSS JOIN LATERAL jsonb_array_elements(
       CASE WHEN jsonb_typeof(tpc.items) = 'array' THEN tpc.items ELSE '[]'::jsonb END
     ) AS elem
     WHERE BTRIM(COALESCE(elem->>'major', '')) = $1
       AND BTRIM(COALESCE(elem->>'grade', '')) = $2
       AND (
         ($3 <> '' AND BTRIM(COALESCE(tpc.school, '')) = $3)
         OR ($4 <> '' AND $5 <> '' AND BTRIM(COALESCE(tpc.province, '')) = $4 AND BTRIM(COALESCE(tpc.region, '')) = $5)
       )
     ORDER BY tpc.updated_at DESC
     LIMIT 1`,
    [major, grade, school, province, region],
  );

  const fromTiming = timing.rows[0];
  if (!fromTiming) return null;
  return {
    periodType: str(fromTiming.hint_period),
    locationScope: str(fromTiming.hint_location),
    studentGender: str(fromTiming.hint_gender),
  };
}

/** فیلدهای دوره/محل را از مجوز مدرسه پر می‌کند — جنسیت مشمولین مجوز جداگانه در permitCohortGenderHint */
export function applyLocationCourseHintToFormData(
  formData: Record<string, unknown>,
  hint: LocationCourseHint | null,
): Record<string, unknown> {
  if (!hint) return formData;
  const next = { ...formData };
  if (!str(next.periodType) && hint.periodType) next.periodType = hint.periodType;
  if (!str(next.locationScope) && !str(next.internshipLocationScope) && hint.locationScope) {
    next.locationScope = hint.locationScope;
  }
  if (!str(next.permitCohortGenderHint) && hint.studentGender) {
    next.permitCohortGenderHint = hint.studentGender;
  }
  return next;
}

export async function enrichLocationFormDataWithCourseHint(
  formData: Record<string, unknown>,
  context: {
    schoolOrgPath: string;
    school?: string;
    province?: string;
    region?: string;
  },
): Promise<Record<string, unknown>> {
  const major = str(formData.major || formData.majorCode);
  const grade = normalizeGradeKey(formData.grade);
  const hint = await fetchLocationCourseHint({
    schoolOrgPath: context.schoolOrgPath,
    major,
    grade,
    school: context.school || str(formData.school),
    province: context.province || str(formData.province),
    region: context.region || str(formData.region),
  });
  return applyLocationCourseHintToFormData(formData, hint);
}
