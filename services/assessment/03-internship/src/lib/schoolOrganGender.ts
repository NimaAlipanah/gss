/**
 * استنتاج جنسیت مشمولین از نوع مدرسه (sida2.gendertype_id) — base-entity.
 * ۱ پسرانه → male ، ۲ دخترانه → female ، ۳ مختلط → both
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganDetailsByPathsMap } from './baseEntityClient.js';
import { normalizeOrgPath } from './orgPath.js';

export type SchoolStudentGenderCode = 'male' | 'female' | 'both';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function readSida2(organ: Record<string, unknown> | undefined): Record<string, unknown> | null {
  if (!organ || typeof organ !== 'object') return null;
  const direct = organ.sida2;
  if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
    return direct as Record<string, unknown>;
  }
  const md = organ.metadata;
  if (md && typeof md === 'object' && !Array.isArray(md)) {
    const nested = (md as Record<string, unknown>).sida2;
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, unknown>;
    }
  }
  return null;
}

export function schoolStudentGenderFromGendertypeId(raw: unknown): SchoolStudentGenderCode | null {
  const n = Number(str(raw));
  if (n === 1) return 'male';
  if (n === 2) return 'female';
  if (n === 3) return 'both';
  return null;
}

export function schoolStudentGenderFromOrganDetails(
  organ: Record<string, unknown> | undefined,
): SchoolStudentGenderCode | null {
  const sida2 = readSida2(organ);
  const fromId = schoolStudentGenderFromGendertypeId(sida2?.gendertype_id);
  if (fromId) return fromId;

  const raw = str(sida2?.gendertype ?? organ?.gender ?? organ?.schoolGender).toUpperCase();
  if (!raw) return null;
  if (['1', 'M', 'MALE', 'BOY', 'BOYS', 'پسر', 'پسرانه'].includes(raw)) return 'male';
  if (['2', 'F', 'FEMALE', 'GIRL', 'GIRLS', 'دختر', 'دخترانه'].includes(raw)) return 'female';
  if (['3', 'MIXED', 'BOTH', 'COED', 'مختلط', 'مشترک'].includes(raw)) return 'both';
  return null;
}

export function applySchoolGenderToFormData(
  formData: Record<string, unknown>,
  schoolGender: SchoolStudentGenderCode | null,
): Record<string, unknown> {
  if (!schoolGender) return formData;
  const next = { ...formData };
  if (!str(next.schoolTypeGender)) {
    next.schoolTypeGender = schoolGender;
    next.schoolGenderInferred = true;
  }
  return next;
}

export async function resolveSchoolStudentGenderByPaths(
  req: AuthenticatedRequest,
  paths: string[],
): Promise<Record<string, SchoolStudentGenderCode>> {
  const unique = [...new Set(paths.map((p) => normalizeOrgPath(p)).filter(Boolean))];
  if (!unique.length) return {};

  const details = await fetchOrganDetailsByPathsMap(req, unique);
  const out: Record<string, SchoolStudentGenderCode> = {};
  for (const path of unique) {
    const gender = schoolStudentGenderFromOrganDetails(details[path] ?? details[normalizeOrgPath(path)]);
    if (gender) out[path] = gender;
  }
  return out;
}
