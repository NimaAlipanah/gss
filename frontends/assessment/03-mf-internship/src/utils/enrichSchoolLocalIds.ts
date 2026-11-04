import { getOrganLocalIdsByPaths } from '../api/baseEntity';
import { lookupOrganLocalIdInMap } from './schoolDisplayName';

type WithSchoolOrgPath = { school_org_path?: string | null; schoolOrgPath?: string | null };

export async function enrichRowsWithSchoolLocalId<T extends WithSchoolOrgPath>(
  rows: T[],
): Promise<(T & { schoolLocalId?: string })[]> {
  const paths = [
    ...new Set(
      rows
        .map((r) => String(r.school_org_path ?? r.schoolOrgPath ?? '').trim())
        .filter(Boolean),
    ),
  ];
  if (!paths.length) return rows;
  const localIds = await getOrganLocalIdsByPaths(paths);
  return rows.map((r) => {
    const path = String(r.school_org_path ?? r.schoolOrgPath ?? '').trim();
    const schoolLocalId = lookupOrganLocalIdInMap(localIds, path);
    return schoolLocalId ? { ...r, schoolLocalId } : r;
  });
}
