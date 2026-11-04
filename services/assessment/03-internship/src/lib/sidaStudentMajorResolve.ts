/**
 * رشتهٔ خود هنرجو برای CourseId سیدا — هر بار زنده از UPRO؛ چیزی ذخیره نمی‌شود.
 * رشتهٔ مجوز کلاس جایگزین نمی‌شود: کلاس ممکن است چند رشتهٔ یک گروه را داشته باشد.
 */
import { query } from '../db/index.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { listGuestMembershipsForGradeIdentity } from './guestStudentMembershipsRepo.js';
import { parseStudentProfileMeta, resolveInternshipAcademicYearKey } from './uproProfileMeta.js';

const ENROLLMENT_LOOKUP_CONCURRENCY = 6;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** کد رشتهٔ سیدا فقط رقم است؛ عنوان رشته کد حساب نمی‌شود. */
export function normalizeSidaMajorCode(raw: unknown): string {
  return str(raw).replace(/\D/g, '');
}

export function pickStudentMajorCode(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    const code = normalizeSidaMajorCode(candidate);
    if (code) return code;
  }
  return '';
}

export function academicYearKeyFromClass(academicYear: unknown): string {
  const latin = str(academicYear)
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
  const m = latin.match(/(1[34]\d{2})/);
  return m ? m[1]! : resolveInternshipAcademicYearKey();
}

async function resolveUproMajorCodes(
  studentUserIds: string[],
  academicYearKey: string,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const queue = [...studentUserIds];
  const client = getBaseEntityInternalClient();
  const worker = async () => {
    while (queue.length) {
      const personId = queue.shift()!;
      try {
        // بدون includeDetails سرویس enrollment را null برمی‌گرداند و major خوانده نمی‌شود.
        const res = await client.resolveStudentEnrollment({
          personId,
          academicYear: academicYearKey,
          includeDetails: true,
        });
        const code = normalizeSidaMajorCode(res?.enrollment?.major);
        if (code) out.set(personId, code);
      } catch (err) {
        console.warn('[sida-student-major] student enrollment failed', {
          personId,
          err: err instanceof Error ? err.message : String(err),
        });
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(ENROLLMENT_LOOKUP_CONCURRENCY, queue.length) }, () => worker()),
  );
  return out;
}

/**
 * اولویت: UPRO زنده ← meta عضویت مهمان ← meta فرم ثبت محل کارورزی.
 * هنرجویی که در هیچ منبعی کد رشته ندارد در خروجی نیست.
 */
export async function resolveStudentMajorCodes(input: {
  studentUserIds: string[];
  academicYear: string;
  schoolOrgPath: string;
}): Promise<Map<string, string>> {
  const ids = [...new Set(input.studentUserIds.map((id) => str(id)).filter(Boolean))];
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const yearKey = academicYearKeyFromClass(input.academicYear);
  const schoolOrgPath = str(input.schoolOrgPath);

  const uproMajors = await resolveUproMajorCodes(ids, yearKey);
  const missing = ids.filter((id) => !uproMajors.has(id));

  const guestById = new Map<string, Record<string, unknown>>();
  const locById = new Map<string, Record<string, unknown>>();
  if (missing.length && schoolOrgPath) {
    const guests = await listGuestMembershipsForGradeIdentity(missing, input.academicYear, schoolOrgPath);
    for (const g of guests) {
      guestById.set(str(g.student_user_id), (g.meta ?? {}) as Record<string, unknown>);
    }
    const loc = await query<{ student_user_id: string; form_data: Record<string, unknown> | null }>(
      `SELECT DISTINCT ON (lr.student_user_id) lr.student_user_id, lr.form_data
       FROM internship.location_registrations lr
       WHERE lr.student_user_id = ANY($1::text[])
         AND lr.school_org_path = $2
       ORDER BY lr.student_user_id, lr.updated_at DESC NULLS LAST`,
      [missing, schoolOrgPath],
    );
    for (const row of loc.rows) {
      if (row.form_data && typeof row.form_data === 'object') {
        locById.set(str(row.student_user_id), row.form_data);
      }
    }
  }

  for (const id of ids) {
    const guestMeta = guestById.get(id);
    const locMeta = locById.get(id);
    const code = pickStudentMajorCode(
      uproMajors.get(id),
      guestMeta?.majorCode,
      guestMeta?.major,
      locMeta ? parseStudentProfileMeta(locMeta, yearKey).majorCode : '',
    );
    if (code) out.set(id, code);
  }
  return out;
}
