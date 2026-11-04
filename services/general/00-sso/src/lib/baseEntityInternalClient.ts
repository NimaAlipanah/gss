import {
  createHttpVocationalPathResolver,
  createHttpOrganSida2ScopePathResolver,
  type VocationalPathResolver,
} from './vocational/index.js';
import type { OrganSida2Criteria } from './vocational/index.js';

export type BaseEntityClientConfig = {
  baseUrl: string;
  internalSecret: string;
  fetchFn?: typeof fetch;
  chunkSize?: number;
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

export function baseEntityClientConfigFromEnv(): BaseEntityClientConfig {
  return {
    baseUrl: resolveBaseUrl(),
    internalSecret: resolveInternalSecret(),
  };
}

export class BaseEntityInternalClient {
  private readonly base: string;
  private readonly internalSecret: string;
  private readonly fetchFn: typeof fetch;
  private readonly chunkSize: number;
  private vocationalResolver: VocationalPathResolver | null = null;

  constructor(config: BaseEntityClientConfig) {
    this.base = normalizeBaseUrl(config.baseUrl);
    this.internalSecret = resolveInternalSecret(config.internalSecret);
    this.fetchFn = config.fetchFn ?? fetch;
    this.chunkSize = config.chunkSize ?? 48;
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
    const res = await this.fetchFn(this.lookupUrl(path), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Internal-Secret': this.internalSecret,
      },
      body: JSON.stringify(body),
    });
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

  async filterInternshipSchoolPrincipalRolesForPerson(
    personId: string,
    roles: string[],
    academicYear?: string | string[],
  ): Promise<string[]> {
    const years = (Array.isArray(academicYear) ? academicYear : academicYear ? [academicYear] : [])
      .map((y) => String(y ?? '').trim())
      .filter((y) => /^\d{4}$/.test(y));
    const data = await this.postJson<{ roles: string[] }>('internship-principal-role-filter', {
      personId,
      roles,
      ...(years.length === 1 ? { academicYear: years[0] } : {}),
      ...(years.length > 1 ? { academicYears: years } : {}),
    });
    return Array.isArray(data?.roles) ? data.roles : [];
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
