import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  filterVocationalSchoolScopedRoles as filterRoles,
  resolveInternshipOrganSida2CriteriaFromEnv,
  VocationalPathCache,
} from './vocational/index.js';

const organSida2PathCache = new VocationalPathCache({ ttlMs: 5 * 60 * 1000 });

const resolveOrganSida2ScopedPaths = organSida2PathCache.wrap(
  getBaseEntityInternalClient().asOrganSida2ScopePathResolver(resolveInternshipOrganSida2CriteriaFromEnv()),
);

/** roles.admin@ / roles.student@ — نوع مدرسه از BE organ-sida2-scope (داینامیک، نه SQL ثابت) */
export async function filterVocationalSchoolScopedRoles(roles: string[]): Promise<string[]> {
  return filterRoles(roles, resolveOrganSida2ScopedPaths);
}
