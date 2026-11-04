import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import {
  buildSqlAndBindForJsonCriteria,
  type JsonFieldCriteria,
} from '../lib/jsonFieldCriteria.js';
import {
  cacheGetOrSet,
  studentProfileScopeCacheToken,
  studentProfileScopeRolesRedisKey,
  ttlStudentProfileScopeRolesSeconds,
} from '../lib/redisHttpCache/index.js';
import { buildOrganSida2FilterSql } from '../lib/studentProfileScopeSida2Sql.js';
import {
  normalizeStudentProfileScope,
  type StudentProfileScope,
} from '../lib/studentProfileScope.js';

const UPRO_PROFILES_TABLE = 'upro.person_organ_profiles';
const IR_ORGANS_TABLE = 'entity.ir_organs';

const ACTIVE_PROFILE_SQL = `
  COALESCE(pop.status, 1) = 1
  AND (pop.start_date IS NULL OR pop.start_date <= CURRENT_DATE)
  AND (pop.end_date IS NULL OR pop.end_date >= CURRENT_DATE)
`;

function isScopedBranchRoleNotation(role: string, branch: string): boolean {
  const full = String(role || '').trim();
  if (!full.includes('@')) return false;
  const br = full.split('@')[0]?.trim().toLowerCase() ?? '';
  const want = String(branch || '').trim().toLowerCase();
  return br === want;
}

function roleNotation(branch: string, path: string): string {
  return `${branch}@${path}`;
}

const UPRO_META_JSONB = 'pop.meta::jsonb';

function schoolAdminActiveYearMetaSql(yearBindIndex: number): string {
  return `COALESCE((${UPRO_META_JSONB}->$${yearBindIndex}::text->>'status')::int, 0) = 1`;
}

function firstPathFromOrPathSql(expr: string): string {
  return `COALESCE(
    NULLIF(TRIM((${expr})[1]::text), ''),
    NULLIF(TRIM(split_part(TRIM(BOTH '{}' FROM ${expr}::text), ',', 1)), '')
  )`;
}

type ProfilePathRow = { path: string; branch: string };

/** فقط upro — بدون JOIN ir_organs */
async function queryProfilePathsMatchingMeta(
  personId: string,
  scope: ReturnType<typeof normalizeStudentProfileScope>,
): Promise<ProfilePathRow[]> {
  const metaCriteria = scope.meta ?? [];
  const metaFrag =
    metaCriteria.length > 0
      ? buildSqlAndBindForJsonCriteria(UPRO_META_JSONB, [scope.academicYear], metaCriteria, 3)
      : { sql: 'TRUE', bind: [] as unknown[] };

  const bind: unknown[] = [personId, scope.branch, ...metaFrag.bind];
  const rows = await sequelize.query<{ path: string | null; branch: string | null }>(
    `SELECT ${firstPathFromOrPathSql('pop.or_path')} AS path, pop.branch
     FROM ${UPRO_PROFILES_TABLE} pop
     WHERE pop.pr_rand_id = $1
       AND pop.branch = $2
       AND ${ACTIVE_PROFILE_SQL}
       AND (${metaFrag.sql})`,
    { bind, type: QueryTypes.SELECT },
  );

  return rows
    .map((row) => ({
      path: String(row.path || '').trim(),
      branch: String(row.branch || scope.branch || '').trim(),
    }))
    .filter((r) => r.path && r.branch);
}

function addRoleNotationsFromProfiles(
  out: Set<string>,
  profiles: ProfilePathRow[],
  matchedPaths: Set<string>,
): void {
  for (const row of profiles) {
    if (matchedPaths.has(row.path)) out.add(roleNotation(row.branch, row.path));
  }
}

/** مسیرهای مدرسه که sida2 آن‌ها با criteria مطابقت دارد */
export async function filterOrganPathsBySida2Criteria(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Set<string>> {
  const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
  const out = new Set<string>();
  if (unique.length === 0 || !sida2Criteria.length) {
    return unique.length === 0 ? out : new Set(unique);
  }

  const sida2Frag = buildOrganSida2FilterSql(sida2Criteria, 2);
  const chunkSize = 64;

  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const bind: unknown[] = [chunk, ...sida2Frag.bind];
    const rows = await sequelize.query<{ path: string }>(
      `SELECT path[1] AS path FROM ${IR_ORGANS_TABLE} o
       WHERE path IS NOT NULL AND array_length(path, 1) > 0
         AND path[1] = ANY($1::text[])
         AND (${sida2Frag.sql})`,
      { bind, type: QueryTypes.SELECT },
    );
    for (const r of rows) if (r?.path) out.add(String(r.path));

    const missing = chunk.filter((p) => !out.has(p));
    if (missing.length === 0) continue;
    const bind2: unknown[] = [missing, ...sida2Frag.bind];
    const rows2 = await sequelize.query<{ path_key: string }>(
      `SELECT array_to_string(path, '') AS path_key FROM ${IR_ORGANS_TABLE} o
       WHERE path IS NOT NULL AND array_length(path, 1) > 0
         AND array_to_string(path, '') = ANY($1::text[])
         AND (${sida2Frag.sql})`,
      { bind: bind2, type: QueryTypes.SELECT },
    );
    for (const r of rows2) if (r?.path_key) out.add(String(r.path_key));
  }

  return out;
}

async function findRoleNotationsMatchingStudentProfileScopeFromDb(
  personId: string,
  scopeInput: StudentProfileScope,
): Promise<Set<string>> {
  const scope = normalizeStudentProfileScope(scopeInput);
  const id = String(personId || '').trim();
  const out = new Set<string>();
  if (!id) return out;

  const metaCriteria = scope.meta ?? [];
  const sida2Criteria = scope.organ?.sida2 ?? [];

  /** مسیر سریع مدیر مدرسه — همان منطق getMySchools / auth (meta::jsonb + سال bind) */
  const isSimpleSchoolAdminYearStatus =
    scope.branch === 'roles.admin' &&
    sida2Criteria.length === 0 &&
    metaCriteria.length === 1 &&
    metaCriteria[0]?.field === 'status' &&
    metaCriteria[0]?.op === 'eq' &&
    Number(metaCriteria[0]?.value) === 1;

  if (isSimpleSchoolAdminYearStatus) {
    const rows = await sequelize.query<{ path: string | null; branch: string | null }>(
      `SELECT ${firstPathFromOrPathSql('pop.or_path')} AS path, pop.branch
       FROM ${UPRO_PROFILES_TABLE} pop
       WHERE pop.pr_rand_id = $1
         AND pop.branch = 'roles.admin'
         AND ${ACTIVE_PROFILE_SQL}
         AND ${schoolAdminActiveYearMetaSql(2)}`,
      { bind: [id, scope.academicYear], type: QueryTypes.SELECT },
    );
    for (const row of rows) {
      const path = String(row.path || '').trim();
      const branch = String(row.branch || 'roles.admin').trim();
      if (path && branch) out.add(roleNotation(branch, path));
    }
    return out;
  }

  const profiles = await queryProfilePathsMatchingMeta(id, scope);
  if (profiles.length === 0) return out;

  if (sida2Criteria.length === 0) {
    for (const row of profiles) out.add(roleNotation(row.branch, row.path));
    return out;
  }

  const paths = profiles.map((p) => p.path);
  const matchedPaths = await filterOrganPathsBySida2Criteria(paths, sida2Criteria);
  addRoleNotationsFromProfiles(out, profiles, matchedPaths);
  return out;
}

/** نقش‌های branch@path که با scope (meta سال + sida2) برای یک شخص match می‌شوند */
export async function findRoleNotationsMatchingStudentProfileScope(
  personId: string,
  scopeInput: StudentProfileScope,
): Promise<Set<string>> {
  const scope = normalizeStudentProfileScope(scopeInput);
  const id = String(personId || '').trim();
  if (!id) return new Set();

  const cacheKey = studentProfileScopeRolesRedisKey(id, studentProfileScopeCacheToken(scope));
  const { value: roles } = await cacheGetOrSet(
    cacheKey,
    ttlStudentProfileScopeRolesSeconds(),
    async () => [...(await findRoleNotationsMatchingStudentProfileScopeFromDb(id, scope))],
  );
  return new Set(roles);
}

/** نقش‌های branch@path هم‌خوان با scope (meta سال + sida2) را فیلتر می‌کند؛ سایر نقش‌ها بدون تغییر */
export async function filterRolesByStudentProfileScope(
  personId: string,
  roles: string[],
  scopeInput: StudentProfileScope,
): Promise<string[]> {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  const scope = normalizeStudentProfileScope(scopeInput);
  const branch = scope.branch ?? 'roles.student';
  const scopedRoles = list.filter((r) => isScopedBranchRoleNotation(r, branch));
  if (scopedRoles.length === 0) return list;

  const eligible = await findRoleNotationsMatchingStudentProfileScope(personId, scope);
  return list.filter((r) => !isScopedBranchRoleNotation(r, branch) || eligible.has(r));
}

/** paths + sida2 criteria → map path→bool (سازگار با vocational-check) */
export async function getOrganSida2ScopeCheckByPaths(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Record<string, boolean>> {
  const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
  const matched =
    sida2Criteria.length > 0
      ? await filterOrganPathsBySida2Criteria(unique, sida2Criteria)
      : new Set(unique);
  return Object.fromEntries(unique.map((p) => [p, matched.has(p)]));
}
