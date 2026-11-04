/**
 * جنسیت هنرجو (ثبت‌کننده) — از totalschool_dbo.students (API داخلی موجود base-entity).
 * نه مجوز (studentGender) و نه نوع مدرسه (schoolTypeGender).
 */
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { normalizeNationalIdDigits } from './supervisorPersonnelInquiry.js';

export type RegistrantGenderCode = 'male' | 'female';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isTruthyFlag(v: unknown): boolean {
  const s = str(v).toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

export function normalizeRegistrantGenderCode(raw: unknown): RegistrantGenderCode | null {
  const g = str(raw).toUpperCase();
  if (g === 'M' || g === 'MALE' || g === '1' || g === 'BOY' || g === 'پسر' || g === 'پسرانه') {
    return 'male';
  }
  if (g === 'F' || g === 'FEMALE' || g === '2' || g === 'GIRL' || g === 'دختر' || g === 'دخترانه') {
    return 'female';
  }
  return null;
}

/** totalschool_dbo.students.sextype_id — ۱ پسر، ۲ دختر */
export function normalizeTotalschoolSextypeId(raw: unknown): RegistrantGenderCode | null {
  const id = str(raw);
  if (id === '1') return 'male';
  if (id === '2') return 'female';
  return normalizeRegistrantGenderCode(raw);
}

export function nationalIdFromFormData(formData: Record<string, unknown>): string {
  return normalizeNationalIdDigits(formData.nationalId ?? formData.natCode);
}

export type RegistrantGenderSource =
  | 'totalschool'
  | 'totalschool_backfill'
  | 'base_entity'
  | 'base_entity_backfill';

const AUTHORITATIVE_SOURCES = new Set<RegistrantGenderSource>([
  'totalschool',
  'totalschool_backfill',
  'base_entity',
  'base_entity_backfill',
]);

export function isAuthoritativeRegistrantGenderSource(source: unknown): boolean {
  return AUTHORITATIVE_SOURCES.has(str(source) as RegistrantGenderSource);
}

/** backfill فقط وقتی registrantGender خالی است — مگر --force */
export function shouldSkipRegistrantGenderBackfill(
  formData: Record<string, unknown>,
  force = false,
): boolean {
  if (force) return false;
  if (isAuthoritativeRegistrantGenderSource(formData.registrantGenderSource)) return true;
  if (normalizeRegistrantGenderCode(formData.registrantGender)) return true;
  return false;
}

/** studentGender روی ثبت محل = فیلد مجوز (مشمولین)؛ نباید با registrantGender قاطی شود. */
export function shouldStripMisplacedStudentGender(formData: Record<string, unknown>): boolean {
  if (isTruthyFlag(formData.schoolGenderInferred)) return true;
  const cohort = str(formData.studentGender).toLowerCase();
  return cohort === 'both' || cohort === 'mixed' || cohort === 'all';
}

export function buildRegistrantGenderPatch(
  gender: RegistrantGenderCode,
  source: RegistrantGenderSource,
  formData: Record<string, unknown>,
): { patch: Record<string, string>; removeKeys: string[] } {
  return {
    patch: {
      registrantGender: gender,
      registrantGenderSource: source,
      gender,
    },
    removeKeys: shouldStripMisplacedStudentGender(formData) ? ['studentGender'] : [],
  };
}

/** نوشتن جنسیت authoritative در form_data — فقط registrantGender (+ آینه gender). */
export function applyRegistrantGenderToFormData(
  formData: Record<string, unknown>,
  gender: RegistrantGenderCode | null,
  source: RegistrantGenderSource,
): Record<string, unknown> {
  if (!gender) return formData;
  const next = { ...formData };
  next.registrantGender = gender;
  next.registrantGenderSource = source;
  next.gender = gender;
  if (shouldStripMisplacedStudentGender(next)) {
    delete next.studentGender;
  }
  return next;
}

const TOTALSCHOOL_LOOKUP_CONCURRENCY = 16;

export async function resolveRegistrantGenderByNatcodes(
  natcodes: string[],
): Promise<Record<string, RegistrantGenderCode | null>> {
  const unique = [...new Set(natcodes.map(normalizeNationalIdDigits).filter((n) => /^\d{10}$/.test(n)))];
  const out: Record<string, RegistrantGenderCode | null> = {};
  if (!unique.length) return out;

  const client = getBaseEntityInternalClient();
  for (let i = 0; i < unique.length; i += TOTALSCHOOL_LOOKUP_CONCURRENCY) {
    const chunk = unique.slice(i, i + TOTALSCHOOL_LOOKUP_CONCURRENCY);
    await Promise.all(
      chunk.map(async (nat) => {
        out[nat] = null;
        try {
          const row = await client.lookupTotalschoolStudentByNationalCode({
            nationalcode: nat,
            fields: ['nationalcode', 'sextype_id'],
          });
          out[nat] = normalizeTotalschoolSextypeId(row?.sextype_id);
        } catch {
          out[nat] = null;
        }
      }),
    );
  }
  return out;
}

export async function enrichLocationFormDataWithRegistrantGender(
  formData: Record<string, unknown>,
  source: RegistrantGenderSource = 'totalschool',
): Promise<Record<string, unknown>> {
  const nat = nationalIdFromFormData(formData);
  if (!/^\d{10}$/.test(nat)) return formData;
  try {
    const map = await resolveRegistrantGenderByNatcodes([nat]);
    return applyRegistrantGenderToFormData(formData, map[nat] ?? null, source);
  } catch {
    return formData;
  }
}
