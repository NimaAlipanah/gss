/**
 * دسترسی گزارش‌های تحلیلی ستاد — باز/بسته و عمق قلمرو برای هر نقش.
 * پیش‌فرض سطح پایین است؛ مدیر اپ از این سیاست مستثنی است.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import { isInternshipAppManager } from './hqAccess.js';
import { resolveTerritoryReportScope } from './internshipTerritoryReportAccess.js';

export const HQ_ANALYTICS_ACCESS_CONFIG_KEY = 'hq_internship_analytics_access';

export const HQ_ANALYTICS_ACCESS_ROLES = ['region_expert', 'province_expert', 'hq'] as const;
export type HqAnalyticsAccessRole = (typeof HQ_ANALYTICS_ACCESS_ROLES)[number];

export const HQ_ANALYTICS_ACCESS_REPORTS = [
  'overview',
  'performance',
  'location',
  'permit',
  'classification',
  'staff_assignment',
  'grade_certificate',
] as const;
export type HqAnalyticsAccessReport = (typeof HQ_ANALYTICS_ACCESS_REPORTS)[number];

export type HqAnalyticsDepth = 'summary' | 'region' | 'school';
export type HqAnalyticsClosedPresentation = 'hidden' | 'disabled';

export type HqAnalyticsReportGrant = {
  enabled: boolean;
  closedPresentation: HqAnalyticsClosedPresentation;
  maxDepth: HqAnalyticsDepth;
};

export type HqAnalyticsAccessPolicy = {
  byRole: Record<HqAnalyticsAccessRole, Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>>;
};

export const HQ_ANALYTICS_REPORT_LABELS_FA: Record<HqAnalyticsAccessReport, string> = {
  overview: 'گزارش جامع',
  performance: 'گزارش عملکردی',
  location: 'گزارش ثبت محل',
  permit: 'گزارش مجوز',
  classification: 'گزارش کلاس‌بندی',
  staff_assignment: 'گزارش تخصیص عوامل',
  grade_certificate: 'گزارش ثبت نمره و گواهینامه',
};

const CLOSED_MESSAGE = 'این گزارش برای نقش شما بسته است';
const DEPTH_MESSAGE = 'این لایه از گزارش برای نقش شما باز نیست';

function isRole(v: string): v is HqAnalyticsAccessRole {
  return (HQ_ANALYTICS_ACCESS_ROLES as readonly string[]).includes(v);
}

function isReport(v: string): v is HqAnalyticsAccessReport {
  return (HQ_ANALYTICS_ACCESS_REPORTS as readonly string[]).includes(v);
}

export function defaultAnalyticsDepth(role: HqAnalyticsAccessRole): HqAnalyticsDepth {
  if (role === 'province_expert') return 'region';
  return 'summary';
}

export function defaultAnalyticsReportGrant(role: HqAnalyticsAccessRole): HqAnalyticsReportGrant {
  return {
    enabled: true,
    closedPresentation: 'hidden',
    maxDepth: defaultAnalyticsDepth(role),
  };
}

export function defaultHqAnalyticsAccessPolicy(): HqAnalyticsAccessPolicy {
  const byRole = {} as HqAnalyticsAccessPolicy['byRole'];
  for (const role of HQ_ANALYTICS_ACCESS_ROLES) {
    const reports = {} as Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>;
    for (const report of HQ_ANALYTICS_ACCESS_REPORTS) {
      reports[report] = defaultAnalyticsReportGrant(role);
    }
    byRole[role] = reports;
  }
  return { byRole };
}

function normalizeGrant(raw: unknown, fallback: HqAnalyticsReportGrant): HqAnalyticsReportGrant {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const p = raw as Record<string, unknown>;
  const maxDepth: HqAnalyticsDepth =
    p.maxDepth === 'school' || p.maxDepth === 'region' || p.maxDepth === 'summary'
      ? p.maxDepth
      : fallback.maxDepth;
  return {
    enabled: typeof p.enabled === 'boolean' ? p.enabled : fallback.enabled,
    closedPresentation: p.closedPresentation === 'disabled' ? 'disabled' : 'hidden',
    maxDepth,
  };
}

export function mergeHqAnalyticsAccessPolicy(raw: unknown): HqAnalyticsAccessPolicy {
  const base = defaultHqAnalyticsAccessPolicy();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as { byRole?: unknown };
  const byRoleRaw = src.byRole && typeof src.byRole === 'object' ? (src.byRole as Record<string, unknown>) : {};
  for (const role of HQ_ANALYTICS_ACCESS_ROLES) {
    const roleRaw = byRoleRaw[role];
    const roleObj = roleRaw && typeof roleRaw === 'object' ? (roleRaw as Record<string, unknown>) : {};
    for (const report of HQ_ANALYTICS_ACCESS_REPORTS) {
      base.byRole[role][report] = normalizeGrant(roleObj[report], base.byRole[role][report]);
    }
  }
  return base;
}

export function roleKeyFromActor(actor: 'hq' | 'province' | 'region'): HqAnalyticsAccessRole {
  if (actor === 'province') return 'province_expert';
  if (actor === 'region') return 'region_expert';
  return 'hq';
}

export type AnalyticsRequestProbe = {
  report: HqAnalyticsAccessReport;
  /** مسیر منطقه فقط اگر دریل باشد، نه قفل هویت کارشناس منطقه */
  regionDrill: boolean;
  schoolDrill: boolean;
  nationwideExport: boolean;
  /** کارشناس منطقه نباید فهرست مناطق هم‌سطح را بگیرد */
  siblingRegionList: boolean;
};

export function probeAnalyticsRequest(input: {
  path: string;
  mode?: string;
  level?: string;
  regionPath?: string;
  schoolCode?: string;
  actorRegionPath?: string | null;
}): (AnalyticsRequestProbe & { ok: true }) | { ok: false } {
  const path = input.path.split('?')[0] || '';
  let report: HqAnalyticsAccessReport | null = null;
  if (path.includes('school-major-progress')) report = 'overview';
  else if (path.includes('overview-report')) report = input.mode === 'performance' ? 'performance' : 'overview';
  else if (path.includes('permit-')) report = 'permit';
  else if (path.includes('location-')) report = 'location';
  else if (path.includes('classification-')) report = 'classification';
  else if (path.includes('staff-assignment-')) report = 'staff_assignment';
  else if (path.includes('grade-certificate-')) report = 'grade_certificate';
  if (!report || !isReport(report)) return { ok: false };

  const level = String(input.level || '').toLowerCase();
  const schoolCode = String(input.schoolCode || '').trim();
  let regionPath = String(input.regionPath || '').trim();
  const ownRegion = String(input.actorRegionPath || '').trim();
  if (ownRegion && regionPath.toLowerCase() === ownRegion.toLowerCase()) regionPath = '';

  const nationwideExport = path.includes('nationwide-export');
  const schoolMajor = path.includes('school-major-progress');
  const schoolDrill = Boolean(schoolCode) || level === 'school' || nationwideExport || schoolMajor;
  const regionDrill = Boolean(regionPath) || level === 'region' || nationwideExport;
  const siblingRegionList = Boolean(ownRegion) && level === 'region' && !schoolCode && !nationwideExport;

  return { ok: true, report, regionDrill, schoolDrill, nationwideExport, siblingRegionList };
}

export type AnalyticsAccessDecision =
  | { ok: true; unrestricted: boolean; maxDepth: HqAnalyticsDepth; grant: HqAnalyticsReportGrant }
  | { ok: false; status: 403; message: string };

export function decideAnalyticsAccess(input: {
  isAppManager: boolean;
  actor: 'hq' | 'province' | 'region' | 'denied';
  policy: HqAnalyticsAccessPolicy;
  probe: AnalyticsRequestProbe;
}): AnalyticsAccessDecision {
  if (input.isAppManager) {
    const grant = defaultAnalyticsReportGrant('hq');
    return { ok: true, unrestricted: true, maxDepth: 'school', grant: { ...grant, enabled: true, maxDepth: 'school' } };
  }
  if (input.actor === 'denied') {
    return { ok: false, status: 403, message: 'دسترسی گزارش برای نقش شما تعریف نشده است' };
  }
  const role = roleKeyFromActor(input.actor);
  const grant = input.policy.byRole[role][input.probe.report];
  if (!grant.enabled) {
    return { ok: false, status: 403, message: CLOSED_MESSAGE };
  }
  if (input.probe.siblingRegionList) {
    return { ok: false, status: 403, message: DEPTH_MESSAGE };
  }
  if (input.probe.schoolDrill && grant.maxDepth !== 'school') {
    return { ok: false, status: 403, message: DEPTH_MESSAGE };
  }
  if (input.probe.regionDrill && grant.maxDepth === 'summary') {
    return { ok: false, status: 403, message: DEPTH_MESSAGE };
  }
  return { ok: true, unrestricted: false, maxDepth: grant.maxDepth, grant };
}

export function redactAnalyticsPayload<T>(data: T, depth: HqAnalyticsDepth): T {
  if (depth === 'school' || !data || typeof data !== 'object') return data;
  const clone = { ...(data as Record<string, unknown>) };
  if ('bySchool' in clone) clone.bySchool = [];
  if (clone.detailTables && typeof clone.detailTables === 'object') {
    clone.detailTables = { ...(clone.detailTables as Record<string, unknown>), schools: [] };
  }
  // territory-breakdown: { level, rows } — defense-in-depth کنار probe سطح
  const level = String(clone.level || '').toLowerCase();
  if (Array.isArray(clone.rows)) {
    if (level === 'school' || (depth === 'summary' && level === 'region')) {
      clone.rows = [];
    }
  }
  if (depth === 'summary') {
    if ('byRegion' in clone) clone.byRegion = [];
    if (clone.detailTables && typeof clone.detailTables === 'object') {
      clone.detailTables = {
        ...(clone.detailTables as Record<string, unknown>),
        regions: [],
        schools: [],
      };
    }
    if (clone.territories && typeof clone.territories === 'object') {
      const t = { ...(clone.territories as Record<string, unknown>) };
      if ('regions' in t) t.regions = [];
      if ('schools' in t) t.schools = [];
      clone.territories = t;
    }
    if (clone.geoBreakdown && typeof clone.geoBreakdown === 'object') {
      clone.geoBreakdown = { ...(clone.geoBreakdown as Record<string, unknown>), byRegion: [] };
    }
  }
  return clone as T;
}

let policyCache: { at: number; doc: HqAnalyticsAccessPolicy } | null = null;
const POLICY_TTL_MS = 15_000;

export function invalidateHqAnalyticsAccessPolicyCache(): void {
  policyCache = null;
}

/** فقط تست: سیاست را بدون دیتابیس در کش می‌گذارد */
export function primeHqAnalyticsAccessPolicyForTests(doc: HqAnalyticsAccessPolicy): void {
  policyCache = { at: Date.now(), doc };
}

export async function loadHqAnalyticsAccessPolicy(): Promise<HqAnalyticsAccessPolicy> {
  if (policyCache && Date.now() - policyCache.at < POLICY_TTL_MS) return policyCache.doc;
  const r = await query<{ config_data: unknown }>(
    `SELECT config_data FROM internship.app_config
     WHERE config_key = $1 AND is_active = true LIMIT 1`,
    [HQ_ANALYTICS_ACCESS_CONFIG_KEY],
  );
  const doc = mergeHqAnalyticsAccessPolicy(r.rows[0]?.config_data);
  policyCache = { at: Date.now(), doc };
  return doc;
}

export function effectiveAnalyticsAccessForRequest(
  req: AuthenticatedRequest,
  policy: HqAnalyticsAccessPolicy,
): {
  unrestricted: boolean;
  actor: 'app_manager' | 'hq' | 'province' | 'region' | 'denied';
  reports: Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>;
} {
  if (isInternshipAppManager(req)) {
    const reports = {} as Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>;
    for (const report of HQ_ANALYTICS_ACCESS_REPORTS) {
      reports[report] = { enabled: true, closedPresentation: 'hidden', maxDepth: 'school' };
    }
    return { unrestricted: true, actor: 'app_manager', reports };
  }
  const scope = resolveTerritoryReportScope(req);
  if (scope.actor === 'denied') {
    const reports = {} as Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>;
    for (const report of HQ_ANALYTICS_ACCESS_REPORTS) {
      reports[report] = { enabled: false, closedPresentation: 'hidden', maxDepth: 'summary' };
    }
    return { unrestricted: false, actor: 'denied', reports };
  }
  const role = roleKeyFromActor(scope.actor);
  return { unrestricted: false, actor: scope.actor, reports: policy.byRole[role] };
}

export async function assertAnalyticsRequestAccess(
  req: AuthenticatedRequest,
): Promise<AnalyticsAccessDecision & { report?: HqAnalyticsAccessReport }> {
  const path = String(req.originalUrl || req.url || '');
  if (path.includes('/analytics/access-effective')) {
    return {
      ok: true,
      unrestricted: isInternshipAppManager(req),
      maxDepth: 'school',
      grant: { enabled: true, closedPresentation: 'hidden', maxDepth: 'school' },
    };
  }
  const scope = resolveTerritoryReportScope(req);
  const probe = probeAnalyticsRequest({
    path,
    mode: String(req.query.mode || ''),
    level: String(req.query.level || ''),
    regionPath: String(req.query.regionPath || ''),
    schoolCode: String(req.query.schoolCode || req.query.schoolKey || ''),
    actorRegionPath: scope.actor === 'region' ? scope.regionPath : null,
  });
  if (!probe.ok) {
    if (path.includes('/analytics/')) {
      return { ok: false, status: 403, message: 'گزارش درخواستی شناخته‌شده نیست' };
    }
    return {
      ok: true,
      unrestricted: false,
      maxDepth: 'summary',
      grant: defaultAnalyticsReportGrant('hq'),
    };
  }
  const policy = await loadHqAnalyticsAccessPolicy();
  const decision = decideAnalyticsAccess({
    isAppManager: isInternshipAppManager(req),
    actor: scope.actor,
    policy,
    probe,
  });
  return decision;
}

export function isKnownAnalyticsRole(value: string): value is HqAnalyticsAccessRole {
  return isRole(value);
}
