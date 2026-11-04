import { getMajorInternshipCatalogByIds } from './majorInternshipCatalogRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeMajorId(raw: unknown): string {
  return str(raw).replace(/\D/g, '');
}

type StudentProfileMajorFields = {
  majorCode?: unknown;
  major?: unknown;
  majorTitle?: unknown;
  majorGroup?: unknown;
  professionalGroupKey?: unknown;
  courseHours?: unknown;
};

export async function applyMajorCatalogToStudentProfiles<T extends Record<string, unknown> & StudentProfileMajorFields>(
  profiles: T[],
): Promise<T[]> {
  const majorIds = [
    ...new Set(
      profiles
        .map((p) => normalizeMajorId(p.majorCode ?? p.major))
        .filter((id) => id.length > 0),
    ),
  ];
  if (!majorIds.length) return profiles;

  const catalog = await getMajorInternshipCatalogByIds(majorIds);
  if (!Object.keys(catalog).length) return profiles;

  return profiles.map((profile) => {
    const majorId = normalizeMajorId(profile.majorCode ?? profile.major);
    if (!majorId) return profile;
    const rec = catalog[majorId];
    if (!rec) return profile;

    return {
      ...profile,
      majorCode: majorId,
      majorTitle: str(profile.majorTitle) || rec.majorTitle,
      major: str(profile.major) || rec.majorTitle || majorId,
      majorGroup: str(profile.majorGroup) || rec.professionalGroupLabel,
      professionalGroupKey: str(profile.professionalGroupKey) || rec.professionalGroupKey,
      courseHours: rec.internshipHours,
    };
  });
}
