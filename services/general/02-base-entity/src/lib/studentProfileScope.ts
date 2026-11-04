import type { JsonFieldCriteria } from './jsonFieldCriteria.js';
import { assertSafeAcademicYearKey } from './jsonFieldCriteria.js';

/** محدودهٔ پروفایل دانش‌آموز در UPRO برای یک سال تحصیلی + فیلتر sida2 مدرسه */
export type StudentProfileScope = {
  /** کلید meta — مثلاً 1404 */
  academicYear: string;
  /** branch در person_organ_profiles — پیش‌فرض roles.student */
  branch?: string;
  /** فیلتر روی meta[academicYear] — مثلاً grade in [11,12] */
  meta?: JsonFieldCriteria;
  /** فیلتر روی entity.ir_organs.sida2 مدرسهٔ همان پروفایل */
  organ?: {
    sida2?: JsonFieldCriteria;
  };
};

/** preset کارورزی — هنرجوی پایه ۱۱/۱۲ در سال ۱۴۰۴، هنرستان (stagetype 12/15/37) */
export function internshipStudentProfileScope(
  academicYear = String(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR ?? '1404').trim() || '1404',
  eligibleGrades: number[] = parseGradeList(process.env.INTERNSHIP_ELIGIBLE_STUDENT_GRADES ?? '11,12'),
): StudentProfileScope {
  return {
    academicYear: assertSafeAcademicYearKey(academicYear),
    branch: 'roles.student',
    meta: [{ field: 'grade', op: 'in', value: eligibleGrades }],
    organ: {
      sida2: [{ field: 'stagetype_id', op: 'in', value: [12, 15, 37] }],
    },
  };
}

/** preset هنرستان — فقط sida2 (برای roles.admin و …) */
export function vocationalOrganSida2Criteria(): JsonFieldCriteria {
  return [{ field: 'stagetype_id', op: 'in', value: [12, 15, 37] }];
}

export type SchoolPrincipalProfileScopeOptions = {
  /** فیلتر روی meta[academicYear] — پیش‌فرض status=1 */
  meta?: JsonFieldCriteria;
  /** فیلتر روی sida2 مدرسه — مثلاً فقط هنرستان در کارورزی */
  organ?: StudentProfileScope['organ'];
};

/**
 * محدودهٔ UPRO برای مدیر مدرسه (roles.admin) در یک سال تحصیلی.
 * محصول‌ها preset خود را می‌سازند: پیش‌ثبت‌نام (همه مدارس) / کارورزی (+ هنرستان).
 */
export function schoolPrincipalProfileScope(
  academicYear: string,
  options?: SchoolPrincipalProfileScopeOptions,
): StudentProfileScope {
  return {
    academicYear: assertSafeAcademicYearKey(academicYear),
    branch: 'roles.admin',
    meta: options?.meta ?? [{ field: 'status', op: 'eq', value: 1 }],
    organ: options?.organ,
  };
}

/** preset پیش‌ثبت‌نام — مدیر مدرسه با meta[year].status = 1 (همه انواع مدرسه) */
export function preRegisterSchoolPrincipalProfileScope(academicYear: string): StudentProfileScope {
  return schoolPrincipalProfileScope(academicYear);
}

/** preset کارورزی — مدیر هنرستان با meta[year].status = 1 + stagetype 12/15/37 */
export function internshipSchoolPrincipalProfileScope(
  academicYear = String(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR ?? '1404').trim() || '1404',
): StudentProfileScope {
  return schoolPrincipalProfileScope(academicYear, {
    organ: { sida2: vocationalOrganSida2Criteria() },
  });
}

function parseGradeList(raw: string): number[] {
  const parsed = String(raw ?? '')
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return parsed.length > 0 ? parsed : [11, 12];
}

export function normalizeStudentProfileScope(scope: StudentProfileScope): StudentProfileScope {
  return {
    academicYear: assertSafeAcademicYearKey(scope.academicYear),
    branch: String(scope.branch ?? 'roles.student').trim() || 'roles.student',
    meta: Array.isArray(scope.meta) ? scope.meta : [],
    organ: {
      sida2: Array.isArray(scope.organ?.sida2) ? scope.organ!.sida2! : [],
    },
  };
}
