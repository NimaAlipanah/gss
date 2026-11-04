import { roleKeyFromNotation } from '../roles';
import { isRouteLaunched } from '../launchPhases';

export const HQ_IMPERSONATE_HASH_ROUTE = 'workflows/hq-impersonate';
export const HQ_RUNTIME_HASH_ROUTE = 'workflows/hq-runtime';
export const HQ_USERS_HASH_ROUTE = 'workflows/hq-users';
export const HQ_RESET_HASH_ROUTE = 'workflows/hq-reset';
export const HQ_ANALYTICS_HASH_ROUTE = 'workflows/hq-analytics';
export const HQ_MONITORING_HASH_ROUTE = 'workflows/permit-monitoring';
export const HQ_PERMIT_VERIFY_HASH_ROUTE = 'workflows/permit-verify';

export function getLegacyRouteFromHash(): string {
  const hash = window.location.hash;
  if (!hash || hash === '#' || hash === '#/') return 'dashboard';
  const raw = hash.startsWith('#/') ? hash.slice(2) : hash.slice(1);
  const q = raw.indexOf('?');
  return q >= 0 ? raw.slice(0, q) : raw;
}

export function getLegacyHashQueryParams(): Record<string, string> {
  const hash = window.location.hash;
  if (!hash || hash === '#' || hash === '#/') return {};
  const raw = hash.startsWith('#/') ? hash.slice(2) : hash.slice(1);
  const q = raw.indexOf('?');
  if (q < 0) return {};
  const out: Record<string, string> = {};
  raw
    .slice(q + 1)
    .split('&')
    .forEach((part) => {
      if (!part) return;
      const eq = part.indexOf('=');
      const key = decodeURIComponent(eq >= 0 ? part.slice(0, eq) : part);
      const val = decodeURIComponent(eq >= 0 ? part.slice(eq + 1) : '');
      if (key) out[key] = val;
    });
  return out;
}

export function navigateLegacyHash(route: string, queryParams?: Record<string, string>): void {
  const normalized = String(route || 'dashboard').replace(/^\/+/, '').replace(/\?.*$/, '');
  if (!queryParams) {
    window.location.hash = `#/${normalized}`;
    return;
  }
  const keys = Object.keys(queryParams).filter((k) => queryParams[k] != null && String(queryParams[k]).trim() !== '');
  if (!keys.length) {
    window.location.hash = `#/${normalized}`;
    return;
  }
  const q = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(queryParams[k]))}`).join('&');
  window.location.hash = `#/${normalized}?${q}`;
}

/** پس از ورود نمایشی، به اولین مسیر فعال فاز جاری هدایت می‌شود. */
export function defaultHashAfterImpersonation(roleNotation: string | null | undefined): string {
  const roleKey = roleNotation ? roleKeyFromNotation(roleNotation) : 'manager';
  const candidates: Record<string, string[]> = {
    manager: ['timing-permission', 'timing-approvals', 'dashboard'],
    region_expert: ['timing-approvals', 'dashboard'],
    province_expert: ['timing-approvals', 'dashboard'],
    hq: ['timing-approvals', 'dashboard'],
    student: ['dashboard'],
    supervisor: ['dashboard'],
    workshop_expert: ['dashboard'],
  };
  const list = candidates[roleKey] ?? ['dashboard'];
  return list.find((r) => isRouteLaunched(roleKey, r)) ?? 'dashboard';
}
