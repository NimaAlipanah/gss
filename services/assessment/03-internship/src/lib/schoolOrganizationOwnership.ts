/**
 * نوع مدرسه از sida2.organizationtype_id (دیکشنری سیدا در Base Entity).
 * غیردولتی = عنوان‌هایی که «غیر دولتی» یا «غیردولتی» دارند.
 * بقیه (از جمله بدون کد، شاهد، و نامشخص) روی مسیر فعلی دولتی/HRM می‌مانند.
 *
 * مرجع عنوان‌ها: schoolOrganizationType.ts در پیش‌ثبت‌نام.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganDetailsByPathsMap } from './baseEntityClient.js';
import { normalizeOrgPath } from './orgPath.js';

export type SchoolOwnership = 'government' | 'non_government';

export type SchoolOwnershipSnapshot = {
  schoolOwnership: SchoolOwnership;
  organizationTypeId: number | null;
};

/** organizationtype_id با عنوان غیردولتی در دیکشنری سیدا */
export const NON_GOVERNMENT_ORGANIZATION_TYPE_IDS = new Set<number>([
  4, 14, 15, 18, 20, 23, 25, 26,
]);

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function parseOrganizationTypeId(raw: unknown): number | null {
  const s = str(raw);
  if (!s || !/^\d+$/.test(s)) return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

export function schoolOwnershipFromOrganizationTypeId(raw: unknown): SchoolOwnership {
  const id = parseOrganizationTypeId(raw);
  if (id != null && NON_GOVERNMENT_ORGANIZATION_TYPE_IDS.has(id)) return 'non_government';
  return 'government';
}

function readSida2(organ: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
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

export function readOrganizationTypeIdFromOrgan(
  organ: Record<string, unknown> | null | undefined,
): number | null {
  const sida2 = readSida2(organ);
  if (!sida2) return null;
  return parseOrganizationTypeId(
    sida2.organizationtype_id ?? sida2.organizationTypeId ?? sida2.organization_type_id,
  );
}

export function schoolOwnershipFromOrgan(
  organ: Record<string, unknown> | null | undefined,
): SchoolOwnershipSnapshot {
  const organizationTypeId = readOrganizationTypeIdFromOrgan(organ);
  return {
    schoolOwnership: schoolOwnershipFromOrganizationTypeId(organizationTypeId),
    organizationTypeId,
  };
}

/** organ پیدا نشود → null تا مقدار قبلی پروفایل بازنویسی نشود. */
export async function resolveSchoolOwnershipByPath(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<SchoolOwnershipSnapshot | null> {
  const path = normalizeOrgPath(schoolOrgPath);
  if (!path) return null;
  const details = await fetchOrganDetailsByPathsMap(req, [path]);
  const organ = details[path] || details[normalizeOrgPath(path)];
  if (!organ || typeof organ !== 'object') return null;
  return schoolOwnershipFromOrgan(organ);
}
