import {
  isSchoolScopedGeneralRole,
  organPathFromRoleNotation,
} from './roleNotation.js';

export type VocationalPathResolver = (paths: string[]) => Promise<Set<string>>;

export async function filterVocationalSchoolScopedRoles(
  roles: string[],
  resolveVocationalPaths: VocationalPathResolver,
): Promise<string[]> {
  const schoolScoped: string[] = [];
  const otherRoles: string[] = [];

  for (const r of roles) {
    const notation = String(r || '').trim();
    if (!notation) continue;
    if (isSchoolScopedGeneralRole(notation)) schoolScoped.push(notation);
    else otherRoles.push(notation);
  }

  if (schoolScoped.length === 0) return roles;

  const pathByRole = new Map<string, string>();
  const paths: string[] = [];
  for (const r of schoolScoped) {
    const path = organPathFromRoleNotation(r);
    if (!path) continue;
    pathByRole.set(r, path);
    paths.push(path);
  }

  if (paths.length === 0) return otherRoles;

  const vocationalPaths = await resolveVocationalPaths([...new Set(paths)]);
  const kept = schoolScoped.filter((r) => {
    const path = pathByRole.get(r);
    return path != null && vocationalPaths.has(path);
  });

  return [...otherRoles, ...kept];
}
