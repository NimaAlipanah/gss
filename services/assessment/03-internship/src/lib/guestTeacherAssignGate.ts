import {
  evaluateGuestTeacherTerritoryPolicy,
  guestTeacherTerritoryBlockMessage,
  type GuestTeacherAddParams,
  type GuestTeacherTerritoryBlockReason,
} from './guestTeacherTerritoryPolicy.js';
import { normalizeOrgPath, profileOrPathMatchesSchool } from './orgPath.js';

export type GuestTeacherAssignBlockReason =
  | 'invalid_national_id'
  | 'host_path_required'
  | 'person_not_found'
  | 'not_art_teacher'
  | 'origin_school_unknown'
  | 'same_school'
  | 'already_guest_other_host'
  | 'already_guest_this_host'
  | 'has_active_class'
  | GuestTeacherTerritoryBlockReason;

const MESSAGES: Record<GuestTeacherAssignBlockReason, string> = {
  invalid_national_id: 'کد ملی باید ۱۰ رقم باشد.',
  host_path_required: 'مسیر هنرستان میزبان مشخص نیست.',
  person_not_found: 'شخصی با این کد ملی یافت نشد.',
  not_art_teacher: 'این شخص هنرآموز یا استادکار نیست.',
  origin_school_unknown: 'محل ابلاغ هنرآموز مشخص نیست.',
  same_school: 'این هنرآموز در همین هنرستان ابلاغ دارد و مهمان محسوب نمی‌شود.',
  already_guest_other_host: 'این هنرآموز در سال جاری به‌عنوان مهمان در هنرستان دیگری فعال است.',
  already_guest_this_host: 'این هنرآموز از قبل به‌عنوان مهمان به هنرستان شما اضافه شده است.',
  has_active_class:
    'این هنرآموز از قبل به یک کلاس فعال کارورزی تخصیص یافته؛ افزودن مهمان در میانهٔ فرایند مجاز نیست.',
  geo_scope_region: guestTeacherTerritoryBlockMessage('geo_scope_region'),
  geo_scope_province: guestTeacherTerritoryBlockMessage('geo_scope_province'),
  origin_export_denied: guestTeacherTerritoryBlockMessage('origin_export_denied'),
  host_import_denied: guestTeacherTerritoryBlockMessage('host_import_denied'),
};

export function guestTeacherAssignBlockMessage(reason: GuestTeacherAssignBlockReason): string {
  return MESSAGES[reason];
}

function pathsAreSameSchool(a: string, b: string): boolean {
  const left = normalizeOrgPath(a);
  const right = normalizeOrgPath(b);
  if (!left || !right) return false;
  if (left === right) return true;
  return profileOrPathMatchesSchool([left], right) || profileOrPathMatchesSchool([right], left);
}

export function evaluateGuestTeacherAssignGate(input: {
  nationalId: string;
  personId: string;
  originSchoolOrgPath: string;
  hostSchoolOrgPath: string;
  alreadyOnHostCadre: boolean;
  activeGuestHostPath: string | null;
  hasActiveClass: boolean;
  territoryPolicy: Pick<GuestTeacherAddParams, 'geographicScope' | 'originExport' | 'hostImport'>;
}): { ok: true } | { ok: false; reason: GuestTeacherAssignBlockReason; message: string } {
  const nationalId = String(input.nationalId || '').trim();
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
    return { ok: false, reason: 'origin_school_unknown', message: MESSAGES.origin_school_unknown };
  }
  if (input.alreadyOnHostCadre || pathsAreSameSchool(origin, host)) {
    return { ok: false, reason: 'same_school', message: MESSAGES.same_school };
  }

  const activeHost = normalizeOrgPath(input.activeGuestHostPath || '');
  if (activeHost) {
    if (activeHost === host) {
      return {
        ok: false,
        reason: 'already_guest_this_host',
        message: MESSAGES.already_guest_this_host,
      };
    }
    return {
      ok: false,
      reason: 'already_guest_other_host',
      message: MESSAGES.already_guest_other_host,
    };
  }

  if (input.hasActiveClass) {
    return { ok: false, reason: 'has_active_class', message: MESSAGES.has_active_class };
  }

  const territory = evaluateGuestTeacherTerritoryPolicy({
    originSchoolOrgPath: origin,
    hostSchoolOrgPath: host,
    policy: input.territoryPolicy,
  });
  if (!territory.ok) {
    return { ok: false, reason: territory.reason, message: territory.message };
  }
  return { ok: true };
}
