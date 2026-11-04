/**
 * قلمرو و فاصله جغرافیایی هنرآموز مهمان — قوانین خالص بدون I/O.
 */
import {
  normalizeOrgPath,
  orgPathWithinScope,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';

export type GuestTeacherGeographicScope = 'same_region' | 'same_province' | 'nationwide';

export type GuestTeacherTerritoryListMode = 'allow_all' | 'deny_all' | 'allow_list' | 'deny_list';

export type GuestTeacherTerritoryRule = {
  mode: GuestTeacherTerritoryListMode;
  paths: string[];
};

export type GuestTeacherAddParams = {
  enabled: boolean;
  /** حذف هنرآموز مهمان از فهرست میزبان — مستقل از افزودن */
  removalEnabled: boolean;
  geographicScope: GuestTeacherGeographicScope;
  originExport: GuestTeacherTerritoryRule;
  hostImport: GuestTeacherTerritoryRule;
};

export const DEFAULT_GUEST_TEACHER_TERRITORY_RULE: GuestTeacherTerritoryRule = {
  mode: 'allow_all',
  paths: [],
};

/** پیش‌فرض: خاموش؛ با روشن شدن بدون محدودیت قلمرو */
export const DEFAULT_GUEST_TEACHER_ADD: GuestTeacherAddParams = {
  enabled: false,
  removalEnabled: false,
  geographicScope: 'nationwide',
  originExport: { ...DEFAULT_GUEST_TEACHER_TERRITORY_RULE, paths: [] },
  hostImport: { ...DEFAULT_GUEST_TEACHER_TERRITORY_RULE, paths: [] },
};

export type GuestTeacherTerritoryBlockReason =
  | 'geo_scope_region'
  | 'geo_scope_province'
  | 'origin_export_denied'
  | 'host_import_denied';

const GEO_MESSAGES: Record<GuestTeacherTerritoryBlockReason, string> = {
  geo_scope_region: 'طبق تنظیمات ستاد، هنرآموز مهمان فقط داخل همان منطقه مجاز است.',
  geo_scope_province: 'طبق تنظیمات ستاد، هنرآموز مهمان فقط داخل همان استان مجاز است.',
  origin_export_denied: 'طبق تنظیمات ستاد، صدور هنرآموز مهمان از هنرستان مبدأ مجاز نیست.',
  host_import_denied: 'طبق تنظیمات ستاد، پذیرش هنرآموز مهمان در هنرستان شما مجاز نیست.',
};

export function guestTeacherTerritoryBlockMessage(reason: GuestTeacherTerritoryBlockReason): string {
  return GEO_MESSAGES[reason];
}

function normalizeMode(raw: unknown): GuestTeacherTerritoryListMode {
  const m = String(raw ?? '').trim();
  if (m === 'deny_all' || m === 'allow_list' || m === 'deny_list' || m === 'allow_all') return m;
  return 'allow_all';
}

function normalizeGeographicScope(raw: unknown): GuestTeacherGeographicScope {
  const m = String(raw ?? '').trim();
  if (m === 'same_region' || m === 'same_province' || m === 'nationwide') return m;
  return 'nationwide';
}

function normalizePathList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const p = normalizeOrgPath(item);
    if (!p || seen.has(p)) continue;
    seen.add(p);
    out.push(p);
  }
  return out;
}

export function normalizeGuestTeacherTerritoryRule(
  raw: unknown,
  fallback: GuestTeacherTerritoryRule = DEFAULT_GUEST_TEACHER_TERRITORY_RULE,
): GuestTeacherTerritoryRule {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    mode: 'mode' in o ? normalizeMode(o.mode) : fallback.mode,
    paths: 'paths' in o ? normalizePathList(o.paths) : [...fallback.paths],
  };
}

export function normalizeGuestTeacherAddParams(
  raw: unknown,
  fallback: GuestTeacherAddParams = DEFAULT_GUEST_TEACHER_ADD,
): GuestTeacherAddParams {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : fallback.enabled,
    removalEnabled: typeof o.removalEnabled === 'boolean' ? o.removalEnabled : fallback.removalEnabled,
    geographicScope:
      'geographicScope' in o ? normalizeGeographicScope(o.geographicScope) : fallback.geographicScope,
    originExport: normalizeGuestTeacherTerritoryRule(o.originExport, fallback.originExport),
    hostImport: normalizeGuestTeacherTerritoryRule(o.hostImport, fallback.hostImport),
  };
}

export function schoolPathMatchesTerritoryList(schoolOrgPath: string, listPaths: string[]): boolean {
  const school = normalizeOrgPath(schoolOrgPath);
  if (!school || !listPaths.length) return false;
  for (const raw of listPaths) {
    const scope = normalizeOrgPath(raw);
    if (!scope) continue;
    if (school === scope) return true;
    if (orgPathWithinScope(school, scope)) return true;
  }
  return false;
}

export function evaluateTerritoryListRule(
  schoolOrgPath: string,
  rule: GuestTeacherTerritoryRule,
): boolean {
  const mode = rule?.mode || 'allow_all';
  if (mode === 'allow_all') return true;
  if (mode === 'deny_all') return false;
  const matched = schoolPathMatchesTerritoryList(schoolOrgPath, rule.paths || []);
  if (mode === 'allow_list') return matched;
  if (mode === 'deny_list') return !matched;
  return true;
}

export function evaluateGuestTeacherGeographicScope(
  originSchoolOrgPath: string,
  hostSchoolOrgPath: string,
  scope: GuestTeacherGeographicScope,
): { ok: true } | { ok: false; reason: GuestTeacherTerritoryBlockReason } {
  if (scope === 'nationwide') return { ok: true };
  const origin = normalizeOrgPath(originSchoolOrgPath);
  const host = normalizeOrgPath(hostSchoolOrgPath);
  if (!origin || !host) return { ok: false, reason: 'geo_scope_province' };

  if (scope === 'same_province') {
    const op = provincePathFromOrgPath(origin);
    const hp = provincePathFromOrgPath(host);
    if (op && hp && op === hp) return { ok: true };
    return { ok: false, reason: 'geo_scope_province' };
  }

  if (scope === 'same_region') {
    const or = regionPathFromOrgPath(origin);
    const hr = regionPathFromOrgPath(host);
    if (or && hr && or === hr) return { ok: true };
    return { ok: false, reason: 'geo_scope_region' };
  }

  return { ok: true };
}

export function evaluateGuestTeacherTerritoryPolicy(input: {
  originSchoolOrgPath: string;
  hostSchoolOrgPath: string;
  policy: Pick<GuestTeacherAddParams, 'geographicScope' | 'originExport' | 'hostImport'>;
}): { ok: true } | { ok: false; reason: GuestTeacherTerritoryBlockReason; message: string } {
  const origin = normalizeOrgPath(input.originSchoolOrgPath);
  const host = normalizeOrgPath(input.hostSchoolOrgPath);

  if (!evaluateTerritoryListRule(origin, input.policy.originExport)) {
    return {
      ok: false,
      reason: 'origin_export_denied',
      message: GEO_MESSAGES.origin_export_denied,
    };
  }
  if (!evaluateTerritoryListRule(host, input.policy.hostImport)) {
    return {
      ok: false,
      reason: 'host_import_denied',
      message: GEO_MESSAGES.host_import_denied,
    };
  }

  const geo = evaluateGuestTeacherGeographicScope(origin, host, input.policy.geographicScope);
  if (!geo.ok) {
    return { ok: false, reason: geo.reason, message: GEO_MESSAGES[geo.reason] };
  }
  return { ok: true };
}
