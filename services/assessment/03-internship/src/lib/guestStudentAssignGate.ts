import { isInternshipPermitGradeKey } from '../integrations/meduSida/schoolCapacity.js';
import type { RegistrantGenderCode } from './locationRegistrantGender.js';
import type { SchoolStudentGenderCode } from './schoolOrganGender.js';
import { normalizeOrgPath } from './orgPath.js';
import { evaluateGuestTerritoryPolicy } from './guestStudentTerritoryPolicy.js';

export type GuestAssignBlockReason =
  | 'invalid_national_id'
  | 'person_not_found'
  | 'not_student'
  | 'not_internship_student'
  | 'ineligible_grade'
  | 'same_school'
  | 'already_guest_other_host'
  | 'already_guest_this_host'
  | 'has_location_registration'
  | 'has_active_class'
  | 'gender_mismatch'
  | 'host_path_required'
  | 'geo_scope_region'
  | 'geo_scope_province'
  | 'origin_export_denied'
  | 'host_import_denied';

export type GuestAssignGateInput = {
  nationalId: string;
  personId: string;
  originSchoolOrgPath: string;
  hostSchoolOrgPath: string;
  grade: string | number | null | undefined;
  activeGuestHostPath: string | null;
  hasLocationRegistration: boolean;
  hasActiveClassMembership: boolean;
  studentGender: RegistrantGenderCode | null;
  hostSchoolGender: SchoolStudentGenderCode | null;
  territoryPolicy?: Pick<
    import('./guestStudentTerritoryPolicy.js').GuestStudentAddParams,
    'geographicScope' | 'originExport' | 'hostImport'
  > | null;
};

export type GuestAssignGateResult =
  | { ok: true }
  | { ok: false; reason: GuestAssignBlockReason; message: string };

const MESSAGES: Record<GuestAssignBlockReason, string> = {
  invalid_national_id:
    'کد ملی باید دقیقاً ۱۰ رقم باشد. ارقام فارسی یا انگلیسی پذیرفته می‌شود و صفر ابتدای کد را هم وارد کنید.',
  person_not_found:
    'شخصی با این کد ملی در پایگاه اشخاص یافت نشد.',
  not_student: 'این شخص دانش‌آموز نیست.',
  not_internship_student:
    'این شخص دانش‌آموز است، ولی در سال جاری به‌عنوان هنرجوی واجد شرایط کارورزی (پایه یازدهم یا دوازدهم هنرستان) ثبت نشده است.',
  ineligible_grade: 'فقط هنرجویان پایه یازدهم و دوازدهم می‌توانند مهمان کارورزی شوند.',
  same_school: 'این هنرجو در همین هنرستان تحصیل می‌کند و مهمان محسوب نمی‌شود.',
  already_guest_other_host: 'این هنرجو در سال جاری به‌عنوان مهمان در هنرستان دیگری فعال است.',
  already_guest_this_host: 'این هنرجو قبلاً به هنرستان شما اضافه شده است.',
  has_location_registration: 'این هنرجو از قبل ثبت محل کارورزی دارد؛ انتقال مهمان در میانهٔ فرایند مجاز نیست.',
  has_active_class: 'این هنرجو در کلاس عملیاتی فعال است؛ ابتدا باید از کلاس مبدأ خارج شود.',
  gender_mismatch: 'جنسیت هنرجو با نوع هنرستان مقصد سازگار نیست.',
  host_path_required: 'مدرسه مقصد مدیر مشخص نیست.',
  geo_scope_region: 'طبق تنظیمات ستاد، مهمان فقط داخل همان منطقه مجاز است.',
  geo_scope_province: 'طبق تنظیمات ستاد، مهمان فقط داخل همان استان مجاز است.',
  origin_export_denied: 'طبق تنظیمات ستاد، صدور مهمان از هنرستان مبدأ این هنرجو مجاز نیست.',
  host_import_denied: 'طبق تنظیمات ستاد، پذیرش مهمان در هنرستان شما مجاز نیست.',
};

export function guestAssignBlockMessage(reason: GuestAssignBlockReason): string {
  return MESSAGES[reason];
}

export function evaluateGuestAssignGate(input: GuestAssignGateInput): GuestAssignGateResult {
  const nationalId = String(input.nationalId || '').replace(/[۰-۹٠-٩]/g, (ch) => {
    const fa = '۰۱۲۳۴۵۶۷۸۹'.indexOf(ch);
    if (fa >= 0) return String(fa);
    const ar = '٠١٢٣٤٥٦٧٨٩'.indexOf(ch);
    return ar >= 0 ? String(ar) : '';
  }).replace(/\D/g, '');
  if (!/^\d{10}$/.test(nationalId)) {
    return { ok: false, reason: 'invalid_national_id', message: MESSAGES.invalid_national_id };
  }
  if (!String(input.personId || '').trim()) {
    return { ok: false, reason: 'person_not_found', message: MESSAGES.person_not_found };
  }

  const host = normalizeOrgPath(input.hostSchoolOrgPath);
  if (!host) {
    return { ok: false, reason: 'host_path_required', message: MESSAGES.host_path_required };
  }

  const origin = normalizeOrgPath(input.originSchoolOrgPath);
  if (!origin) {
    return { ok: false, reason: 'not_internship_student', message: MESSAGES.not_internship_student };
  }

  if (origin === host) {
    return { ok: false, reason: 'same_school', message: MESSAGES.same_school };
  }

  const gradeKey = String(input.grade ?? '').trim();
  if (!gradeKey || !isInternshipPermitGradeKey(gradeKey)) {
    return { ok: false, reason: 'ineligible_grade', message: MESSAGES.ineligible_grade };
  }

  const activeHost = input.activeGuestHostPath ? normalizeOrgPath(input.activeGuestHostPath) : '';
  if (activeHost) {
    if (activeHost === host) {
      return { ok: false, reason: 'already_guest_this_host', message: MESSAGES.already_guest_this_host };
    }
    return { ok: false, reason: 'already_guest_other_host', message: MESSAGES.already_guest_other_host };
  }

  if (input.hasLocationRegistration) {
    return {
      ok: false,
      reason: 'has_location_registration',
      message: MESSAGES.has_location_registration,
    };
  }

  if (input.hasActiveClassMembership) {
    return { ok: false, reason: 'has_active_class', message: MESSAGES.has_active_class };
  }

  if (
    input.studentGender &&
    input.hostSchoolGender &&
    input.hostSchoolGender !== 'both' &&
    input.studentGender !== input.hostSchoolGender
  ) {
    return { ok: false, reason: 'gender_mismatch', message: MESSAGES.gender_mismatch };
  }

  if (input.territoryPolicy) {
    const territory = evaluateGuestTerritoryPolicy({
      originSchoolOrgPath: origin,
      hostSchoolOrgPath: host,
      policy: input.territoryPolicy,
    });
    if (!territory.ok) {
      return {
        ok: false,
        reason: territory.reason,
        message: territory.message || MESSAGES[territory.reason],
      };
    }
  }

  return { ok: true };
}
