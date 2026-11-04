import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganLocalIdsByPathsMap,
  fetchStudentProfilesAtOrgan,
  fetchOrganDetailsByPathsMap,
} from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { normalizeOrgPath } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type StudentProfileHint = {
  fatherName?: string;
  studentFatherName?: string;
  birthDate?: string;
  birthday?: string;
  nationalId?: string;
  natCode?: string;
  name?: string;
};

/** کش مشترک برای صدور گروهی — جلوگیری از N× (organ + کل هنرجویان مدرسه + brief). */
export type CertificateIssueLookupCache = {
  schoolLocalId: string;
  profilesByStudentId: Map<string, StudentProfileHint>;
};

function hintFromProfileAndBrief(
  meta: Record<string, unknown>,
  brief: { displayName?: string; nationalCode?: string } | undefined,
): StudentProfileHint {
  return {
    name: str(brief?.displayName),
    fatherName: str(meta.fatherName || meta.studentFatherName),
    birthDate: str(meta.birthDate || meta.birthday),
    nationalId: str(brief?.nationalCode),
  };
}

/**
 * یک‌بار organ + پروفایل‌های مدرسه + briefs همهٔ هنرجویان هدف را می‌گیرد.
 * بدون این، صدور گروهی برای هر نفر دوباره لیست کامل مدرسه را می‌کشد.
 */
export async function prefetchCertificateIssueLookups(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  studentUserIds: string[],
): Promise<CertificateIssueLookupCache> {
  const path = normalizeOrgPath(schoolOrgPath);
  const ids = [...new Set(studentUserIds.map((id) => str(id)).filter(Boolean))];
  const profilesByStudentId = new Map<string, StudentProfileHint>();

  const [schoolLocalId, organDetails] = await Promise.all([
    resolveSchoolLocalId(req, schoolOrgPath),
    path ? fetchOrganDetailsByPathsMap(req, [path]) : Promise.resolve({} as Record<string, Record<string, unknown>>),
  ]);

  const organ = path ? organDetails[path] : undefined;
  const orRandId = str(organ?.randId ?? organ?.rand_id);

  const organProfiles = orRandId ? await fetchStudentProfilesAtOrgan(req, orRandId) : [];
  const organById = new Map(
    organProfiles
      .map((p) => [str(p.prRandId), p] as const)
      .filter(([id]) => Boolean(id)),
  );

  const briefs = ids.length
    ? await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(ids)
    : new Map();

  for (const uid of ids) {
    const hit = organById.get(uid);
    const meta =
      hit?.meta && typeof hit.meta === 'object' ? (hit.meta as Record<string, unknown>) : {};
    profilesByStudentId.set(uid, hintFromProfileAndBrief(meta, briefs.get(uid)));
  }

  return { schoolLocalId: str(schoolLocalId), profilesByStudentId };
}

export async function fetchStudentProfileForSchool(
  req: AuthenticatedRequest,
  studentUserId: string,
  schoolOrgPath: string,
): Promise<StudentProfileHint | null> {
  const uid = str(studentUserId);
  if (!uid) return null;

  const cache = await prefetchCertificateIssueLookups(req, schoolOrgPath, [uid]);
  const hint = cache.profilesByStudentId.get(uid);
  if (!hint) return null;
  if (!hint.name && !hint.nationalId && !hint.fatherName && !hint.birthDate) {
    return null;
  }
  return hint;
}

export async function resolveSchoolLocalId(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<string> {
  const path = str(schoolOrgPath);
  if (!path) return '';
  const map = await fetchOrganLocalIdsByPathsMap(req, [path]);
  return str(map[path]);
}
