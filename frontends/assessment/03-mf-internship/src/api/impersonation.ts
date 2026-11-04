/**
 * کلاینت «جانشینی سشن» (ورود نمایشی برای تست/پایلوت) — هم‌تراز با پیش‌ثبت‌نام.
 * این APIها توسط Gateway به سرویس SSO پروکسی می‌شوند. app = 'internship'.
 */
import { BASE_ENTITY_API_BASE, SSO_API_BASE, APP_NAME } from './config';

const BASE = `${SSO_API_BASE}/impersonate`;

export interface ImpersonationConfigDto {
  enabled: boolean;
  ttlMinutes: number;
  allowedActorRoleBranches: string[];
  requiredActorOrgPath: string;
}

export interface ImpersonationResolvePerson {
  randId: string;
  natcode: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string;
}

export interface ImpersonationResolveResult {
  person: ImpersonationResolvePerson;
  ssoUser: { id: number; username: string; displayName: string | null } | null;
  roles: string[];
  hasSsoUser: boolean;
  canImpersonate: boolean;
}

export interface SsoAppRoleDto {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
}

export interface BaseEntityOrganDto {
  randId?: string;
  localId?: string | null;
  name?: string | null;
  path?: string[] | string | null;
}

export interface ImpersonationTarget {
  row_id: number | null;
  id: string;
  username: string;
  displayName: string;
  natcode: string;
  roles: string[];
}

export interface ImpersonationStatusActive {
  active: true;
  app: string;
  activeRole: string | null;
  startedAt: string;
  expiresAt: string;
  ttlMinutes: number;
  target: ImpersonationTarget;
  original: { id: string; displayName: string };
  logId: number;
}

export type ImpersonationStatus = ImpersonationStatusActive | { active: false };

export interface ImpersonationLogRow {
  id: number;
  app: string;
  reason: string;
  actor: {
    userId: number | null;
    personsUcid: string;
    username: string | null;
    displayName: string | null;
    roles: string[];
  };
  target: {
    userId: number | null;
    personsUcid: string;
    natcode: string;
    username: string | null;
    displayName: string | null;
    roles: string[];
  };
  activeRole: string | null;
  ttlMinutes: number;
  startedAt: string;
  expiresAt: string;
  endedAt: string | null;
  endReason: string | null;
  ipAddress: string | null;
}

export interface StartImpersonationInput {
  nationalId: string;
  app?: string;
  activeRole?: string | null;
  ttlMinutes?: number;
  reason?: string;
}

export interface StartImpersonationResult {
  target: ImpersonationTarget;
  original: { id: string; displayName: string };
  app: string;
  activeRole: string | null;
  startedAt: string;
  expiresAt: string;
  ttlMinutes: number;
  logId: number;
}

export interface CloseImpersonationLogResult {
  logId: number;
  endedAt: string;
  endReason: string;
  sessionStopped: boolean;
}

export class ImpersonationApiError extends Error {
  status: number;
  code: string | null;
  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.name = 'ImpersonationApiError';
    this.status = status;
    this.code = code;
  }
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    cache: 'no-store',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || body.ok === false) {
    const message =
      typeof body.message === 'string'
        ? body.message
        : typeof body.error === 'string'
          ? body.error
          : res.statusText || 'خطا در ارتباط با سرویس جانشینی سشن';
    const code = typeof body.code === 'string' ? body.code : null;
    throw new ImpersonationApiError(message, res.status, code);
  }
  return (body.data ?? body) as T;
}

export async function getImpersonationConfig(): Promise<ImpersonationConfigDto> {
  return fetchJson<ImpersonationConfigDto>(`${BASE}/config`, { method: 'GET' });
}

export async function putImpersonationConfig(
  input: Partial<ImpersonationConfigDto>,
): Promise<ImpersonationConfigDto> {
  return fetchJson<ImpersonationConfigDto>(`${BASE}/config`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function resolveImpersonationTarget(nationalId: string): Promise<ImpersonationResolveResult> {
  return fetchJson<ImpersonationResolveResult>(`${BASE}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ nationalId }),
  });
}

export async function getSsoAppRoles(appName = APP_NAME): Promise<SsoAppRoleDto[]> {
  const raw = await fetchJson<{ app?: string; roles?: SsoAppRoleDto[] } | SsoAppRoleDto[]>(
    `${SSO_API_BASE}/app-roles/${encodeURIComponent(appName)}`,
    { method: 'GET' },
  );
  if (Array.isArray(raw)) return raw;
  return Array.isArray(raw.roles) ? raw.roles : [];
}

export async function resolveOrganByLocalId(localId: string): Promise<BaseEntityOrganDto | null> {
  const q = new URLSearchParams();
  q.set('local_id', localId);
  q.set('limit', '2');
  const raw = await fetchJson<{ ok?: boolean; data?: BaseEntityOrganDto[] }>(
    `${BASE_ENTITY_API_BASE}/organs?${q.toString()}`,
    { method: 'GET' },
  );
  const rows = Array.isArray(raw.data) ? raw.data : [];
  return rows[0] ?? null;
}

export async function startImpersonation(input: StartImpersonationInput): Promise<StartImpersonationResult> {
  return fetchJson<StartImpersonationResult>(`${BASE}/start`, {
    method: 'POST',
    body: JSON.stringify({ app: APP_NAME, ...input }),
  });
}

export async function stopImpersonation(reason?: string) {
  return fetchJson<{ active: false; restored: boolean }>(`${BASE}/stop`, {
    method: 'POST',
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

export async function getImpersonationStatus(): Promise<ImpersonationStatus> {
  return fetchJson<ImpersonationStatus>(`${BASE}/status`, { method: 'GET' });
}

export async function getImpersonationLog(params: { limit?: number; offset?: number; app?: string } = {}): Promise<ImpersonationLogRow[]> {
  const q = new URLSearchParams();
  if (params.limit != null) q.set('limit', String(params.limit));
  if (params.offset != null) q.set('offset', String(params.offset));
  q.set('app', params.app ?? APP_NAME);
  const suffix = q.toString() ? `?${q.toString()}` : '';
  return fetchJson<ImpersonationLogRow[]>(`${BASE}/log${suffix}`, { method: 'GET' });
}

export async function closeImpersonationLog(logId: number): Promise<CloseImpersonationLogResult> {
  return fetchJson<CloseImpersonationLogResult>(`${BASE}/log/${encodeURIComponent(String(logId))}/close`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

const IMPERSONATION_END_REASON_LABELS_FA: Record<string, string> = {
  admin_closed: 'بستن ادمین',
  manual_stop: 'خروج دستی',
  manual_stop_banner: 'خروج از نوار تست',
  ttl_expired: 'انقضای زمان',
};

export function impersonationEndReasonLabelFa(
  endReason: string | null | undefined,
  endedAt: string | null | undefined,
): string {
  if (!endedAt) return 'در جریان';
  const key = String(endReason ?? '').trim();
  if (!key) return '—';
  return IMPERSONATION_END_REASON_LABELS_FA[key] ?? key;
}
