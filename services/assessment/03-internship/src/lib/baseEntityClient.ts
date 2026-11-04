import type { AuthenticatedRequest } from '../middleware/auth.js';
import { nationalIdLookupCandidates } from './nationalIdDigits.js';
import { isSchoolOrgPath, normalizeOrgPath, orgPathFromRoleNotation } from './orgPath.js';

const BASE_ENTITY_SERVICE = (process.env.BASE_ENTITY_URL || 'http://localhost:4001').replace(/\/+$/, '');

const DEFAULT_ORGAN_PATH_CHUNK_SIZE = 32;
const DEFAULT_ORGAN_PATH_CHUNK_CONCURRENCY = 6;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

async function fetchOrganPathChunksParallel<T>(
  paths: string[],
  fetchChunk: (chunk: string[]) => Promise<Record<string, T> | null | undefined>,
  options?: { chunkSize?: number; concurrency?: number },
): Promise<Record<string, T>> {
  const unique = [...new Set(paths.map((p) => str(p)).filter(Boolean))];
  if (!unique.length) return {};

  const chunkSize = options?.chunkSize ?? DEFAULT_ORGAN_PATH_CHUNK_SIZE;
  const concurrency = Math.max(1, options?.concurrency ?? DEFAULT_ORGAN_PATH_CHUNK_CONCURRENCY);
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += chunkSize) {
    chunks.push(unique.slice(i, i + chunkSize));
  }

  const out: Record<string, T> = {};
  for (let i = 0; i < chunks.length; i += concurrency) {
    const batch = chunks.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map((chunk) =>
        fetchChunk(chunk).catch(() => null),
      ),
    );
    for (const row of results) {
      if (!row || typeof row !== 'object') continue;
      Object.assign(out, row);
    }
  }
  return out;
}

function gatewayHeaders(req: AuthenticatedRequest): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const uid = str(req.headers['x-user-id'] ?? req.user?.id);
  if (uid) h['X-User-Id'] = uid;
  const roles = str(req.headers['x-user-roles']);
  if (roles) h['X-User-Roles'] = roles;
  const active = str(req.headers['x-active-role'] ?? req.user?.activeRole);
  if (active) h['X-Active-Role'] = active;
  const auth = str(req.headers.authorization);
  if (auth) h.authorization = auth;
  const cookie = str(req.headers.cookie);
  if (cookie) h.cookie = cookie;
  return h;
}

function baseEntityAbsoluteUrl(apiPath: string): string {
  const p = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  return `${BASE_ENTITY_SERVICE}/api/v1/base-entity${p}`;
}

async function baseEntityJson<T>(
  req: AuthenticatedRequest,
  path: string,
): Promise<{ res: globalThis.Response; json: T }> {
  const url = baseEntityAbsoluteUrl(path);
  const res = await fetch(url, { method: 'GET', headers: gatewayHeaders(req) });
  const json = (await res.json().catch(() => ({}))) as T;
  return { res, json };
}

export type BaseEntityProfileRow = {
  prRandId?: string;
  orRandId?: string;
  orPath?: string[] | null;
  branch?: string;
  meta?: Record<string, unknown> | null;
  status?: number;
};

/** نام واحدهای سازمانی از مسیر — path → name */
export async function fetchOrganNamesByPathsMap(
  req: AuthenticatedRequest,
  paths: string[],
  options?: { chunkSize?: number; concurrency?: number },
): Promise<Record<string, string>> {
  return fetchOrganPathChunksParallel(paths, async (chunk) => {
    const qs = chunk.map((p) => encodeURIComponent(p)).join(',');
    const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, string> }>(
      req,
      `/organs/by-paths?paths=${qs}`,
    );
    if (!res.ok || !json?.data || typeof json.data !== 'object') return null;
    return json.data;
  }, options);
}

/** پروفایل‌های یک branch در واحد سازمانی (مدرسه) */
export async function fetchProfilesAtOrgan(
  req: AuthenticatedRequest,
  orRandId: string,
  branch: string,
  options?: { maxPages?: number },
): Promise<BaseEntityProfileRow[]> {
  const organId = str(orRandId);
  const branchKey = str(branch);
  if (!organId || !branchKey) return [];

  const all: BaseEntityProfileRow[] = [];
  let page = 1;
  const limit = 100;
  // هنرجویان مدرسه ممکن است بیش از ۲۰۰۰ نفر باشند؛ سقف قابل تنظیم
  const maxPages = Math.min(Math.max(1, Number(options?.maxPages) || 20), 200);

  while (page <= maxPages) {
    const qs = new URLSearchParams({
      branch: branchKey,
      or_rand_id: organId,
      status: '1',
      page: String(page),
      limit: String(limit),
    });
    const { res, json } = await baseEntityJson<{
      ok?: boolean;
      data?: BaseEntityProfileRow[];
      pagination?: { total?: number };
    }>(req, `/profiles?${qs.toString()}`);
    if (!res.ok) break;

    const rows = Array.isArray(json?.data) ? json.data : [];
    all.push(...rows);
    const total = Number(json?.pagination?.total ?? 0);
    if (rows.length < limit || (total > 0 && all.length >= total)) break;
    page += 1;
  }

  return all;
}

/** پروفایل roles.student یک شخص — مستقل از مدرسهٔ مدیر (برای استعلام مهمان) */
export async function fetchStudentProfilesByPersonId(
  req: AuthenticatedRequest,
  personId: string,
): Promise<BaseEntityProfileRow[]> {
  const id = str(personId);
  if (!id) return [];
  const qs = new URLSearchParams({
    pr_rand_id: id,
    branch: 'roles.student',
    status: '1',
    page: '1',
    limit: '20',
  });
  const { res, json } = await baseEntityJson<{
    ok?: boolean;
    data?: BaseEntityProfileRow[];
  }>(req, `/profiles?${qs.toString()}`);
  if (!res.ok || !Array.isArray(json?.data)) return [];
  return json.data;
}

/** پروفایل‌های roles.student در یک واحد سازمانی (مدرسه) — صفحه‌بندی گسترده برای بارگذاری کامل */
export async function fetchStudentProfilesAtOrgan(
  req: AuthenticatedRequest,
  orRandId: string,
): Promise<BaseEntityProfileRow[]> {
  const fromEnv = Number.parseInt(str(process.env.INTERNSHIP_STUDENT_PROFILE_MAX_PAGES), 10);
  const maxPages = Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 100;
  return fetchProfilesAtOrgan(req, orRandId, 'roles.student', { maxPages });
}

const INTERNSHIP_SCHOOL_STAFF_BRANCHES = [
  'apps.internship.roles.supervisor',
  'apps.internship.roles.workshop-expert',
] as const;

/**
 * شاخه‌های شناخته‌شدهٔ کادر (fallback وقتی لیست کامل organ در دسترس نباشد).
 */
export const SCHOOL_CADRE_UPRO_BRANCHES = [
  'roles.admin',
  'roles.staff',
  'roles.teacher',
  'roles.mvn-amoozesh',
  'roles.mvn-parvaresh',
  'roles.mvn-ejra',
  ...INTERNSHIP_SCHOOL_STAFF_BRANCHES,
] as const;

function isStudentUproBranch(branch: string): boolean {
  const b = str(branch).toLowerCase();
  return b === 'roles.student' || b.endsWith('.roles.student') || b.endsWith('/student');
}

/** مربی ناظر و سرپرست کارگاه مدرسه — برای تخصیص نیرو */
export async function fetchInternshipSchoolStaffProfilesAtOrgan(
  req: AuthenticatedRequest,
  orRandId: string,
): Promise<BaseEntityProfileRow[]> {
  const out: BaseEntityProfileRow[] = [];
  for (const branch of INTERNSHIP_SCHOOL_STAFF_BRANCHES) {
    const rows = await fetchProfilesAtOrgan(req, orRandId, branch);
    out.push(...rows.map((row) => ({ ...row, branch: row.branch || branch })));
  }
  return out;
}

/**
 * همهٔ پروفایل‌های فعال واحد سازمانی به‌جز هنرجو — منبع کادر مدرسه.
 * ترجیح: یک کوئری بدون فیلتر branch؛ در صورت خطا fallback به شاخه‌های شناخته‌شده.
 */
export async function fetchSchoolCadreProfilesAtOrgan(
  req: AuthenticatedRequest,
  orRandId: string,
): Promise<BaseEntityProfileRow[]> {
  const organId = str(orRandId);
  if (!organId) return [];

  const fromEnv = Number.parseInt(str(process.env.INTERNSHIP_CADRE_PROFILE_MAX_PAGES), 10);
  const maxPages = Math.min(
    Math.max(1, Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 50),
    200,
  );

  const all: BaseEntityProfileRow[] = [];
  let page = 1;
  let usedFullOrganFetch = false;
  while (page <= maxPages) {
    const qs = new URLSearchParams({
      or_rand_id: organId,
      status: '1',
      page: String(page),
      limit: '100',
    });
    const { res, json } = await baseEntityJson<{
      ok?: boolean;
      data?: BaseEntityProfileRow[];
      pagination?: { total?: number };
    }>(req, `/profiles?${qs.toString()}`);
    if (!res.ok) break;
    usedFullOrganFetch = true;
    const rows = Array.isArray(json?.data) ? json.data : [];
    all.push(...rows);
    const total = Number(json?.pagination?.total ?? 0);
    if (rows.length < 100 || (total > 0 && all.length >= total)) break;
    page += 1;
  }

  let source = all;
  if (!usedFullOrganFetch) {
    const batches = await Promise.all(
      SCHOOL_CADRE_UPRO_BRANCHES.map(async (branch) => {
        const rows = await fetchProfilesAtOrgan(req, organId, branch, { maxPages });
        return rows.map((row) => ({ ...row, branch: str(row.branch) || branch }));
      }),
    );
    source = batches.flat();
  }

  const byPersonBranch = new Map<string, BaseEntityProfileRow>();
  for (const row of source) {
    const personId = str(row.prRandId);
    const branch = str(row.branch);
    if (!personId || !branch || isStudentUproBranch(branch)) continue;
    byPersonBranch.set(`${personId}::${branch}`, { ...row, branch });
  }
  return [...byPersonBranch.values()];
}

/** local_id واحدهای سازمانی برای مسیرهای داده‌شده */
export async function fetchOrganLocalIdsByPathsMap(
  req: AuthenticatedRequest,
  paths: string[],
  options?: { chunkSize?: number; concurrency?: number },
): Promise<Record<string, string>> {
  return fetchOrganPathChunksParallel(paths, async (chunk) => {
    const qs = chunk.map((p) => encodeURIComponent(p)).join(',');
    const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, string> }>(
      req,
      `/organs/local-ids-by-paths?paths=${qs}`,
    );
    if (!res.ok || !json?.data || typeof json.data !== 'object') return null;
    const out: Record<string, string> = {};
    for (const [path, localId] of Object.entries(json.data)) {
      const lid = str(localId);
      if (lid) out[normalizeOrgPath(path)] = lid;
    }
    return out;
  }, options);
}

/** کد واحد (local_id) مدرسه از نقش فعال (مسیر سطح مدرسه) */
export async function resolveSchoolLocalIdForUser(
  req: AuthenticatedRequest,
): Promise<{ orgPath: string; schoolLocalId: string } | null> {
  const activeRole = str(req.user?.activeRole ?? req.headers['x-active-role']);
  const orgPath = orgPathFromRoleNotation(activeRole);
  if (!orgPath) return null;

  if (!isSchoolOrgPath(orgPath)) {
    return { orgPath, schoolLocalId: '' };
  }

  const localIds = await fetchOrganLocalIdsByPathsMap(req, [orgPath]);
  const schoolLocalId = str(localIds[normalizeOrgPath(orgPath)]);
  if (!schoolLocalId) return { orgPath, schoolLocalId: '' };
  return { orgPath, schoolLocalId };
}

/** جزئیات organ (شامل sida2) برای مسیرهای داده‌شده */
export async function fetchOrganDetailsByPathsMap(
  req: AuthenticatedRequest,
  paths: string[],
  options?: { chunkSize?: number; concurrency?: number },
): Promise<Record<string, Record<string, unknown>>> {
  return fetchOrganPathChunksParallel<Record<string, unknown>>(paths, async (chunk) => {
    const qs = chunk.map((p) => encodeURIComponent(p)).join(',');
    const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, Record<string, unknown>> }>(
      req,
      `/organs/details-by-paths?paths=${qs}`,
    );
    if (!res.ok || !json?.data || typeof json.data !== 'object') return null;
    return json.data;
  }, options);
}

/**
 * یک organ با local_id دقیق — برای resolve مدرسهٔ اصلی ضمیمه (hrm.mainunit_id).
 * ترجیح: status=1؛ در غیر این صورت اولین ردیف.
 */
export async function fetchOrganByLocalId(
  req: AuthenticatedRequest,
  localId: string,
): Promise<Record<string, unknown> | null> {
  const lid = str(localId);
  if (!lid) return null;
  const qs = new URLSearchParams({
    local_id: lid,
    limit: '10',
    page: '1',
  });
  const { res, json } = await baseEntityJson<{
    ok?: boolean;
    data?: Array<Record<string, unknown>>;
  }>(req, `/organs?${qs.toString()}`);
  if (!res.ok || !Array.isArray(json?.data) || json.data.length === 0) return null;

  const exact = json.data.filter((row) => str(row.localId ?? row.local_id) === lid);
  const pool = exact.length ? exact : json.data;
  const active = pool.find((row) => Number(row.status ?? 1) === 1);
  return active || pool[0] || null;
}

export type BaseEntityPersonBrief = {
  randId: string;
  firstName: string;
  lastName: string;
  nationalCode: string;
  displayName: string;
};

/** تجمیع شخص — endpoint موجود GET /persons/:id/full (بدون تغییر base-entity) */
export type BaseEntityPersonFull = {
  randId: string;
  nationalCode: string;
  firstName: string;
  lastName: string;
  fatherName: string;
  displayName: string;
  birthDate: string;
  birthMeta: Record<string, unknown> | null;
};

export async function fetchPersonFullByRandId(
  req: AuthenticatedRequest,
  personRandId: string,
): Promise<BaseEntityPersonFull | null> {
  const id = str(personRandId);
  if (!id) return null;
  try {
    const { res, json } = await baseEntityJson<{
      ok?: boolean;
      data?: Record<string, unknown>;
    }>(req, `/persons/${encodeURIComponent(id)}/full`);
    if (!res.ok || !json?.data || typeof json.data !== 'object') return null;
    const row = json.data;
    const firstName = str(row.firstName ?? row.fname);
    const lastName = str(row.lastName ?? row.lname);
    const displayName = [firstName, lastName].filter(Boolean).join(' ').trim();
    const birthMeta =
      row.birthMeta && typeof row.birthMeta === 'object' && !Array.isArray(row.birthMeta)
        ? (row.birthMeta as Record<string, unknown>)
        : row.birth_meta && typeof row.birth_meta === 'object' && !Array.isArray(row.birth_meta)
          ? (row.birth_meta as Record<string, unknown>)
          : null;
    return {
      randId: str(row.randId ?? row.rand_id) || id,
      nationalCode: str(row.nationalCode ?? row.natcode),
      firstName,
      lastName,
      fatherName: str(row.fatherName ?? row.father_name),
      displayName: displayName || str(row.randId ?? row.rand_id) || id,
      birthDate: str(row.birthDate ?? row.birth_date),
      birthMeta,
    };
  } catch {
    return null;
  }
}

function personBriefFromRow(
  row: Record<string, unknown>,
  fallbackNationalId: string,
): BaseEntityPersonBrief | null {
  const randId = str(row.randId ?? row.rand_id);
  if (!randId) return null;
  const firstName = str(row.firstName ?? row.fname);
  const lastName = str(row.lastName ?? row.lname);
  const displayName = [firstName, lastName].filter(Boolean).join(' ').trim();
  return {
    randId,
    firstName,
    lastName,
    nationalCode: str(row.nationalCode ?? row.natcode) || fallbackNationalId,
    displayName: displayName || randId,
  };
}

function rowNationalIdMatches(row: Record<string, unknown>, nationalId: string): boolean {
  const candidates = nationalIdLookupCandidates(row.nationalCode ?? row.natcode);
  return candidates.includes(nationalId);
}

export type OrganHierarchyItem = {
  randId?: string;
  localId?: string;
  name?: string;
  path?: string;
  childrenCount?: number;
};

/** فرزندان مستقیم یک مسیر سازمانی. vocationalOnly فقط برای سطح مدرسه معنی دارد. */
export async function fetchOrganHierarchy(
  req: AuthenticatedRequest,
  parentPath: string,
  options?: { vocationalOnly?: boolean },
): Promise<{ type: string; items: OrganHierarchyItem[] } | null> {
  const parent = normalizeOrgPath(parentPath);
  if (!parent) return null;
  const qs = new URLSearchParams({ parentPath: parent });
  if (options?.vocationalOnly) qs.set('vocationalOnly', '1');
  try {
    const { res, json } = await baseEntityJson<{
      ok?: boolean;
      data?: { type?: string; items?: OrganHierarchyItem[] };
    }>(req, `/organs/hierarchy?${qs.toString()}`);
    if (!res.ok || !json?.ok || !json.data || !Array.isArray(json.data.items)) return null;
    return { type: str(json.data.type), items: json.data.items };
  } catch {
    return null;
  }
}

/** جستجوی شخص در پایگاه اشخاص با کد ملی — سراسری، نه محدود به مدرسهٔ مدیر */
export async function fetchPersonByNationalCode(
  req: AuthenticatedRequest,
  nationalId: string,
): Promise<BaseEntityPersonBrief | null> {
  const candidates = nationalIdLookupCandidates(nationalId);
  if (!candidates.length) return null;

  try {
    for (const nat of candidates) {
      if (nat.length < 8 || nat.length > 12) continue;
      const qs = encodeURIComponent(nat);
      const { res, json } = await baseEntityJson<{
        ok?: boolean;
        data?: Record<string, unknown>;
      }>(req, `/persons/by-natcode?natcode=${qs}`);
      const row = json?.data;
      if (!res.ok || !row || typeof row !== 'object' || Array.isArray(row)) continue;
      if (!rowNationalIdMatches(row, nat)) continue;
      const brief = personBriefFromRow(row, nat);
      if (brief) return brief;
    }
    return null;
  } catch {
    return null;
  }
}
