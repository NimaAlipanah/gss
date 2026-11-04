import {
  createHttpVocationalPathResolver,
  createHttpOrganSida2ScopePathResolver,
  type VocationalPathResolver,
} from './vocational/index.js';
import type { OrganSida2Criteria } from './vocational/index.js';
import { resolveNationalId10 } from './nationalIdDigits.js';

export type BaseEntityClientConfig = {
  baseUrl: string;
  internalSecret: string;
  fetchFn?: typeof fetch;
  chunkSize?: number;
  timeoutMs?: number;
};

export type PersonBrief = {
  displayName: string;
  nationalCode: string;
};

export type ExpertLookupRole = 'region_expert' | 'province_expert' | 'hq';

type JsonRecord = Record<string, unknown>;

function normalizeBaseUrl(url: string): string {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '');
}

function resolveInternalSecret(explicit?: string): string {
  const v = String(explicit ?? '').trim();
  if (v) return v;
  return (
    String(process.env.BASE_ENTITY_INTERNAL_SECRET ?? '').trim() ||
    String(process.env.INTERNAL_API_SECRET ?? '').trim() ||
    'change-me-internal'
  );
}

function resolveBaseUrl(explicit?: string): string {
  const v = normalizeBaseUrl(explicit ?? '');
  if (v) return v;
  return normalizeBaseUrl(process.env.BASE_ENTITY_URL || 'http://localhost:4001');
}

const DEFAULT_INTERNAL_TIMEOUT_MS = 8_000;
const MAX_INTERNAL_TIMEOUT_MS = 60_000;

export function resolveBaseEntityInternalTimeoutMs(explicit?: number): number {
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0) {
    return Math.min(explicit, MAX_INTERNAL_TIMEOUT_MS);
  }
  const fromEnv = Number(process.env.BASE_ENTITY_INTERNAL_TIMEOUT_MS);
  if (Number.isFinite(fromEnv) && fromEnv > 0) {
    return Math.min(fromEnv, MAX_INTERNAL_TIMEOUT_MS);
  }
  return DEFAULT_INTERNAL_TIMEOUT_MS;
}

export function baseEntityClientConfigFromEnv(): BaseEntityClientConfig {
  return {
    baseUrl: resolveBaseUrl(),
    internalSecret: resolveInternalSecret(),
    timeoutMs: resolveBaseEntityInternalTimeoutMs(),
  };
}

export class BaseEntityInternalClient {
  private readonly base: string;
  private readonly internalSecret: string;
  private readonly fetchFn: typeof fetch;
  private readonly chunkSize: number;
  private readonly timeoutMs: number;
  private vocationalResolver: VocationalPathResolver | null = null;

  constructor(config: BaseEntityClientConfig) {
    this.base = normalizeBaseUrl(config.baseUrl);
    this.internalSecret = resolveInternalSecret(config.internalSecret);
    this.fetchFn = config.fetchFn ?? fetch;
    this.chunkSize = config.chunkSize ?? 48;
    this.timeoutMs = resolveBaseEntityInternalTimeoutMs(config.timeoutMs);
    if (!this.base) {
      throw new Error('BASE_ENTITY_URL is required for BaseEntityInternalClient');
    }
    if (!this.internalSecret) {
      throw new Error('BASE_ENTITY_INTERNAL_SECRET (or INTERNAL_API_SECRET) is required');
    }
  }

  private lookupUrl(path: string): string {
    return `${this.base}/api/v1/base-entity/internal/lookup/${path.replace(/^\/+/, '')}`;
  }

  private async postJson<T>(path: string, body: JsonRecord): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchFn(this.lookupUrl(path), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Internal-Secret': this.internalSecret,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new Error(`base-entity internal ${path} timed out after ${this.timeoutMs}ms`);
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`base-entity internal ${path} timed out after ${this.timeoutMs}ms`);
      }
      throw err;
    }
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T; message?: string } | null;
    if (!res.ok || !json?.ok) {
      const msg = json?.message || `HTTP ${res.status}`;
      throw new Error(`base-entity internal ${path} failed: ${msg}`);
    }
    return json.data as T;
  }

  asVocationalPathResolver(sida2Criteria?: OrganSida2Criteria): VocationalPathResolver {
    if (sida2Criteria?.length) {
      return createHttpVocationalPathResolver({
        baseEntityBaseUrl: this.base,
        internalSecret: this.internalSecret,
        fetchFn: this.fetchFn,
        chunkSize: this.chunkSize,
        sida2Criteria,
      });
    }
    if (!this.vocationalResolver) {
      this.vocationalResolver = createHttpVocationalPathResolver({
        baseEntityBaseUrl: this.base,
        internalSecret: this.internalSecret,
        fetchFn: this.fetchFn,
        chunkSize: this.chunkSize,
      });
    }
    return this.vocationalResolver;
  }

  asOrganSida2ScopePathResolver(sida2Criteria: OrganSida2Criteria): VocationalPathResolver {
    return createHttpOrganSida2ScopePathResolver({
      baseEntityBaseUrl: this.base,
      internalSecret: this.internalSecret,
      fetchFn: this.fetchFn,
      chunkSize: this.chunkSize,
      sida2Criteria,
    });
  }

  async findCellphonesForPersonIds(personIds: string[]): Promise<string[]> {
    const data = await this.postJson<{ phones: string[] }>('cellphones-by-person-ids', { personIds });
    return Array.isArray(data?.phones) ? data.phones : [];
  }

  async fetchPersonBriefsByRandIds(personIds: string[]): Promise<Map<string, PersonBrief>> {
    const data = await this.postJson<Record<string, PersonBrief>>('person-briefs-by-ids', { personIds });
    return new Map(Object.entries(data ?? {}));
  }

  /** lookup موجود totalschool — بدون تغییر base-entity (sextype_id → جنسیت هنرجو). */
  async lookupTotalschoolStudentByNationalCode(input: {
    nationalcode: string;
    fields?: string[];
  }): Promise<Record<string, string | null> | null> {
    const nationalcode = resolveNationalId10(input.nationalcode);
    if (!nationalcode) return null;
    return this.postJson<Record<string, string | null>>('totalschool-students/lookup', {
      nationalcode,
      fields: input.fields ?? ['nationalcode', 'sextype_id'],
    });
  }

  async resolveSchoolOrgPathsForManagers(managerPersonIds: string[]): Promise<Map<string, string>> {
    const data = await this.postJson<Record<string, string>>('school-paths-for-managers', {
      managerPersonIds,
    });
    return new Map(Object.entries(data ?? {}));
  }

  async resolveSchoolOrgPathForManager(managerPersonId: string): Promise<string | null> {
    const map = await this.resolveSchoolOrgPathsForManagers([managerPersonId]);
    return map.get(String(managerPersonId || '').trim()) || null;
  }

  async findExpertPersonIds(role: ExpertLookupRole, schoolOrgPath: string): Promise<string[]> {
    const data = await this.postJson<{ personIds: string[] }>('expert-person-ids', {
      role,
      schoolOrgPath,
    });
    return Array.isArray(data?.personIds) ? data.personIds : [];
  }

  async fetchOrganLocalIdsByPaths(orgPaths: string[]): Promise<Map<string, string>> {
    const data = await this.postJson<Record<string, string>>('local-ids-by-paths', { paths: orgPaths });
    return new Map(Object.entries(data ?? {}));
  }

  async fetchOrganNamesByPaths(orgPaths: string[]): Promise<Map<string, string>> {
    const data = await this.postJson<Record<string, string>>('names-by-paths', { paths: orgPaths });
    return new Map(Object.entries(data ?? {}));
  }

  async filterInternshipStudentRolesForPerson(personId: string, roles: string[]): Promise<string[]> {
    const data = await this.postJson<{ roles: string[] }>('internship-student-role-filter', {
      personId,
      roles,
    });
    return Array.isArray(data?.roles) ? data.roles : [];
  }

  /** resolve ثبت‌نام دانش‌آموز از UPRO — پایه/رشته/مسیر مدرسه مبدأ */
  async resolveStudentEnrollment(input: {
    personId: string;
    academicYear?: string;
    includeDetails?: boolean;
    schoolOrgPath?: string | null;
  }): Promise<{
    isStudent: boolean;
    roles: string[];
    primaryRole: string | null;
    schoolOrgPath: string | null;
    enrollment: {
      academicYear: string;
      grade: number | null;
      major: string | null;
      stage: number | null;
      term: number | null;
      status: number | null;
    } | null;
  }> {
    return this.postJson('student-enrollment/resolve', { ...input });
  }

  async filterInternshipSchoolPrincipalRolesForPerson(
    personId: string,
    roles: string[],
    academicYear?: string,
  ): Promise<string[]> {
    const data = await this.postJson<{ roles: string[] }>('internship-principal-role-filter', {
      personId,
      roles,
      ...(academicYear ? { academicYear } : {}),
    });
    return Array.isArray(data?.roles) ? data.roles : [];
  }

  /** همهٔ branch@path مطابق scope (مثلاً مدیر هنرستان سال جاری) — بدون وابستگی به نقش هدر */
  async findRolesMatchingStudentProfileScope(
    personId: string,
    scope: Record<string, unknown>,
  ): Promise<string[]> {
    const data = await this.postJson<{ roles: string[] }>('student-profile-scope/find-roles', {
      personId,
      scope,
    });
    return Array.isArray(data?.roles) ? data.roles : [];
  }

  /**
   * ابلاغ معلم نمونه از HRM (سال جاری).
   * حداقل یکی از prRandId / nationalId / employeeId / orgUnitCode لازم است.
   * orgUnitCode: تطبیق با محل ابلاغ؛ includeMainSchool پیش‌فرض true
   * (ضمیمه → عوامل و پرسنل از ضمیمه و خودِ اصلی، بدون ضمیمهٔ خواهر).
   */
  async lookupHrmEblaghMoalemNemone(input: {
    prRandId?: string;
    prRandIds?: string[];
    nationalId?: string;
    nationalIds?: string[];
    employeeId?: string;
    employeeIds?: string[];
    orgUnitCode?: string;
    orgUnitCodes?: string[];
    includeMainSchool?: boolean;
  }): Promise<{
    items: Array<Record<string, unknown>>;
    count: number;
    academicYearScope: string;
    truncated: boolean;
  }> {
    return this.postJson('hrm-eblagh-moalem-nemone', { ...input });
  }

  async createPersonOrganProfile(input: {
    pr_rand_id: string;
    or_rand_id: string;
    branch: string;
    or_path?: string[];
    meta?: Record<string, unknown>;
  }): Promise<Record<string, unknown>> {
    const url = `${this.base}/api/v1/base-entity/internal/profiles`;
    let res: Response;
    try {
      res = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Internal-Secret': this.internalSecret,
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: JSON.stringify({
          pr_rand_id: input.pr_rand_id,
          or_rand_id: input.or_rand_id,
          branch: input.branch,
          or_path: input.or_path,
          status: 1,
          meta: input.meta,
        }),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        throw new Error(`base-entity internal profiles timed out after ${this.timeoutMs}ms`);
      }
      throw err;
    }
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: Record<string, unknown>;
      message?: string;
    } | null;
    if (!res.ok || !json?.ok) {
      const msg = json?.message || `HTTP ${res.status}`;
      throw new Error(`base-entity internal profiles failed: ${msg}`);
    }
    return json.data ?? {};
  }
}

let defaultClient: BaseEntityInternalClient | null = null;

export function getBaseEntityInternalClient(config?: Partial<BaseEntityClientConfig>): BaseEntityInternalClient {
  if (!config && defaultClient) return defaultClient;
  const merged = { ...baseEntityClientConfigFromEnv(), ...config };
  const client = new BaseEntityInternalClient(merged);
  if (!config) defaultClient = client;
  return client;
}
