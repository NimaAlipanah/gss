/**
 * Resolve و قواعد local id مدرسه برای کلاس‌بندی، تخصیص ساعت و نمره.
 * مقدار از کلاینت پذیرفته نمی‌شود؛ شکست resolve → رشته خالی (ذخیره قطع نمی‌شود).
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganLocalIdsByPathsMap } from './baseEntityClient.js';
import { fetchOrganLocalIdsByPaths } from './entityContactLookup.js';
import { lookupMainAttachedSchoolByUnitCode } from './mainAttachedSchoolListRepo.js';
import { normalizeOrgPath } from './orgPath.js';
import { pickSidaStudentIdentityCode } from './nationalIdDigits.js';
import { resolveCadreSourceFromAttachedListRow } from './schoolCadreAnnexResolve.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function readMetaLocalId(meta: Record<string, unknown> | null | undefined, keys: string[]): string {
  if (!meta || typeof meta !== 'object') return '';
  for (const key of keys) {
    const direct = str(meta[key]);
    if (direct) return direct;
  }
  return '';
}

export async function resolveSchoolLocalIdByPath(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<string> {
  const path = normalizeOrgPath(schoolOrgPath);
  if (!path) return '';
  try {
    const map = await fetchOrganLocalIdsByPathsMap(req, [path]);
    return str(map[path]);
  } catch (err) {
    console.warn('[school-local-id] resolve by path failed', {
      path,
      err: err instanceof Error ? err.message : String(err),
    });
    return '';
  }
}

export async function resolveSchoolLocalIdsByPathsInternal(
  schoolOrgPaths: string[],
): Promise<Map<string, string>> {
  const paths = [...new Set(schoolOrgPaths.map((p) => normalizeOrgPath(p)).filter(Boolean))];
  const out = new Map<string, string>();
  if (!paths.length) return out;
  try {
    const map = await fetchOrganLocalIdsByPaths(paths);
    for (const [path, localId] of map.entries()) {
      const lid = str(localId);
      if (lid) out.set(normalizeOrgPath(path), lid);
    }
  } catch (err) {
    console.warn('[school-local-id] internal batch resolve failed', {
      count: paths.length,
      err: err instanceof Error ? err.message : String(err),
    });
  }
  return out;
}

export async function resolveMainUnitLocalId(schoolLocalId: string): Promise<string> {
  const login = str(schoolLocalId);
  if (!login) return '';
  const listRow = await lookupMainAttachedSchoolByUnitCode(login);
  const resolved = resolveCadreSourceFromAttachedListRow({
    unitCode: login,
    mainUnitCode: listRow?.mainUnitCode,
  });
  return str(resolved.mainunitId) || login;
}

export async function resolveSchoolAndMainUnitLocalIds(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<{ schoolLocalId: string; mainUnitLocalId: string }> {
  const schoolLocalId = await resolveSchoolLocalIdByPath(req, schoolOrgPath);
  if (!schoolLocalId) return { schoolLocalId: '', mainUnitLocalId: '' };
  const mainUnitLocalId = await resolveMainUnitLocalId(schoolLocalId);
  return { schoolLocalId, mainUnitLocalId: mainUnitLocalId || schoolLocalId };
}

/** SchoolId سیدا: مهمان = مبدأ؛ اگر مبدأ نبود خالی (نه میزبان). عادی = مدرسه کلاس. */
export function sidaSchoolLocalIdForStudent(input: {
  classSchoolLocalId: string;
  guestOriginSchoolLocalId?: string | null;
  isGuest?: boolean;
}): string {
  const origin = str(input.guestOriginSchoolLocalId);
  if (origin) return origin;
  if (input.isGuest) return '';
  return str(input.classSchoolLocalId);
}

/** مقدار پر را با کد میزبان عوض نمی‌کند؛ مبدأ می‌تواند میزبانِ غلط را اصلاح کند. */
export function nextSidaSchoolLocalId(input: {
  existing: string;
  next: string;
  hostSchoolLocalId: string;
}): string {
  const existing = str(input.existing);
  const next = str(input.next);
  const host = str(input.hostSchoolLocalId);
  if (!next) return existing;
  if (!existing) return next;
  if (host && next === host) return existing;
  return next;
}

export function guestOriginSchoolLocalIdFromMeta(
  meta: Record<string, unknown> | null | undefined,
): string {
  return readMetaLocalId(meta, ['originSchoolLocalId', 'origin_school_local_id']);
}

export function pickStudentNationalId(...candidates: unknown[]): string {
  return pickSidaStudentIdentityCode(...candidates);
}