/**
 * اسکوپ APIهای رصد مجوز کارآموزی — ستاد / استان / منطقه / مدرسه.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isInternshipAppManager } from './hqAccess.js';
import { orgPathTier, orgPathWithinScope } from './orgPath.js';
import { SQL_SCHOOL_KEY } from './hqInternshipAnalyticsQuery.js';

export const SQL_SCHOOL_KEY_PR = SQL_SCHOOL_KEY.replace(/\bform_data\b/g, 'pr.form_data');

/** کلید مدرسه برای رصد ثبت محل کارورزی */
export const SQL_LOCATION_SCHOOL_KEY_LR = `COALESCE(NULLIF(BTRIM(lr.school_org_path), ''), 'نامشخص')`;

/** کلید مدرسه برای رصد کلاس‌بندی */
export const SQL_CLASSIFICATION_SCHOOL_KEY_OC = `COALESCE(NULLIF(BTRIM(oc.school_org_path), ''), 'نامشخص')`;

/** کلید مدرسه برای رصد تخصیص نیروی اداری */
export const SQL_STAFF_ASSIGNMENT_SCHOOL_KEY_CSP = `COALESCE(NULLIF(BTRIM(csp.school_org_path), ''), 'نامشخص')`;

/** کلید مدرسه برای رصد نمرات و گواهی */
export const SQL_GRADE_CERTIFICATE_SCHOOL_KEY = `COALESCE(NULLIF(BTRIM(oc.school_org_path), ''), 'نامشخص')`;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function monitoringFirstOrgPath(req: AuthenticatedRequest): string | null {
  const p = req.user?.role?.orgPath?.[0];
  return p ? str(p) : null;
}

function roleNotationsFromRequest(req: AuthenticatedRequest): string[] {
  const rh = str(req.headers['x-user-roles']);
  const branch = str(req.user?.role?.branch);
  const parts = [...rh.split(','), branch].map((s) => s.trim()).filter(Boolean);
  return [...new Set(parts)];
}

function isInternshipTerritoryStaff(req: AuthenticatedRequest): boolean {
  return roleNotationsFromRequest(req).some((r) =>
    /apps\.internship\.roles\.(hq|province-expert|region-expert)@/i.test(r),
  );
}

function isSchoolManager(req: AuthenticatedRequest): boolean {
  if (req.user?.role?.level === 'school') return true;
  return roleNotationsFromRequest(req).some((r) =>
    /apps\.internship\.roles\.(manager|principal|admin)@/i.test(r),
  );
}

export function userCanViewInternshipMonitoring(req: AuthenticatedRequest): boolean {
  if (!req.user?.id) return false;
  if (isInternshipAppManager(req)) return true;
  if (isInternshipTerritoryStaff(req)) return true;
  if (isSchoolManager(req)) return true;
  return false;
}

/**
 * آیا بازیگر رصد (ستاد / استان / منطقه / مدیر مدرسه) school_org_path این گواهی را پوشش می‌دهد؟
 * بدون چک قلمرو = IDOR بین مدارس — هرگز فقط با userCanViewInternshipMonitoring اجازه نده.
 */
export function monitoringActorCoversSchoolOrgPath(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): boolean {
  if (!userCanViewInternshipMonitoring(req)) return false;
  const path = str(schoolOrgPath);
  if (!path) return false;
  if (isInternshipAppManager(req)) return true;
  const orgToken = monitoringFirstOrgPath(req);
  if (!orgToken) return false;
  return orgPathWithinScope(path, orgToken);
}

export type MonitoringActor = 'hq' | 'region_tree' | 'school';

export type MonitoringScopeBuildInput = {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
};

export type MonitoringScopeOk = {
  ok: true;
  actor: MonitoringActor;
  orgToken: string | null;
  canGeoFilter: boolean;
  allowSchoolCodeLookup: boolean;
  extraWhereSql: string;
  params: unknown[];
};

export type MonitoringScopeBuild = MonitoringScopeOk | { ok: false; status: number; message: string };

function sqlTerritoryLikeScopeFor(schoolKeySql: string, paramIndex: number): string {
  return `${schoolKeySql} ILIKE ($${paramIndex}::text || '%')`;
}

export function monitoringScopeHasTerritorialLock(
  scope: MonitoringScopeOk,
  filters: MonitoringScopeBuildInput,
): boolean {
  if (scope.actor === 'region_tree' || scope.actor === 'school') return true;
  return Boolean(str(filters.provincePath) || str(filters.regionPath) || str(filters.schoolKey));
}

export function buildMonitoringScopeWithSchoolKey(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  schoolKeySql: string,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  const provincePath = str(filters.provincePath);
  const regionPath = str(filters.regionPath);
  const schoolKey = str(filters.schoolKey);
  const level = req.user?.role?.level;
  const sqlTerritoryLikeScope = (paramIndex: number) => sqlTerritoryLikeScopeFor(schoolKeySql, paramIndex);

  if (isInternshipAppManager(req)) {
    const params: unknown[] = [];
    const parts: string[] = [];
    let n = sqlParamBase;
    if (provincePath) {
      parts.push(`${schoolKeySql} ILIKE ($${n}::text || '%')`);
      params.push(provincePath);
      n += 1;
    }
    if (regionPath) {
      parts.push(`${schoolKeySql} ILIKE ($${n}::text || '%')`);
      params.push(regionPath);
      n += 1;
    }
    if (schoolKey) {
      parts.push(`TRIM(${schoolKeySql}) = TRIM($${n}::text)`);
      params.push(schoolKey);
      n += 1;
    }
    const extra = parts.length ? ` AND (${parts.join(' AND ')})` : '';
    return {
      ok: true,
      actor: 'hq',
      orgToken: monitoringFirstOrgPath(req),
      canGeoFilter: true,
      allowSchoolCodeLookup: true,
      extraWhereSql: extra,
      params,
    };
  }

  if (isInternshipTerritoryStaff(req)) {
    const orgToken = monitoringFirstOrgPath(req);
    if (!orgToken) {
      return { ok: false, status: 400, message: 'orgPath نقش کاربر یافت نشد' };
    }
    const tier = orgPathTier(orgToken);
    const actorTier = tier === 'province' ? 'province' : tier === 'region' ? 'region' : level === 'province' ? 'province' : 'region';

    const params: unknown[] = [orgToken];
    let extra = ` AND ${sqlTerritoryLikeScope(sqlParamBase)}`;
    let n = sqlParamBase + 1;

    if (actorTier === 'province' && regionPath) {
      if (!regionPath.toLowerCase().startsWith(orgToken.toLowerCase())) {
        return { ok: false, status: 400, message: 'منطقهٔ انتخابی خارج از استان شماست' };
      }
      extra += ` AND ${schoolKeySql} ILIKE ($${n}::text || '%')`;
      params.push(regionPath);
      n += 1;
    }
    if (schoolKey) {
      if (!schoolKey.toLowerCase().startsWith(orgToken.toLowerCase())) {
        return { ok: false, status: 400, message: 'مدرسهٔ انتخابی خارج از محدودهٔ دسترسی شماست' };
      }
      if (actorTier === 'province' && regionPath && !schoolKey.toLowerCase().startsWith(regionPath.toLowerCase())) {
        return { ok: false, status: 400, message: 'مدرسه خارج از منطقهٔ انتخابی است' };
      }
      extra += ` AND TRIM(${schoolKeySql}) = TRIM($${n}::text)`;
      params.push(schoolKey);
      n += 1;
    }
    return {
      ok: true,
      actor: 'region_tree',
      orgToken,
      canGeoFilter: actorTier === 'province',
      allowSchoolCodeLookup: true,
      extraWhereSql: extra,
      params,
    };
  }

  if (isSchoolManager(req)) {
    const orgToken = monitoringFirstOrgPath(req);
    if (!orgToken) {
      return { ok: false, status: 400, message: 'orgPath نقش مدرسه یافت نشد' };
    }
    return {
      ok: true,
      actor: 'school',
      orgToken,
      canGeoFilter: false,
      allowSchoolCodeLookup: true,
      extraWhereSql: ` AND ${sqlTerritoryLikeScope(sqlParamBase)}`,
      params: [orgToken],
    };
  }

  return { ok: false, status: 403, message: 'دسترسی به رصد مجوز کارآموزی برای این نقش فعال نیست' };
}

export function buildInternshipMonitoringScope(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  return buildMonitoringScopeWithSchoolKey(req, filters, SQL_SCHOOL_KEY_PR, sqlParamBase);
}

export function buildLocationMonitoringScope(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  return buildMonitoringScopeWithSchoolKey(req, filters, SQL_LOCATION_SCHOOL_KEY_LR, sqlParamBase);
}

export function buildClassificationMonitoringScope(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  return buildMonitoringScopeWithSchoolKey(req, filters, SQL_CLASSIFICATION_SCHOOL_KEY_OC, sqlParamBase);
}

export function buildStaffAssignmentMonitoringScope(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  return buildMonitoringScopeWithSchoolKey(req, filters, SQL_STAFF_ASSIGNMENT_SCHOOL_KEY_CSP, sqlParamBase);
}

export function buildGradeCertificateMonitoringScope(
  req: AuthenticatedRequest,
  filters: MonitoringScopeBuildInput,
  sqlParamBase = 1,
): MonitoringScopeBuild {
  return buildMonitoringScopeWithSchoolKey(req, filters, SQL_GRADE_CERTIFICATE_SCHOOL_KEY, sqlParamBase);
}

/** نرمال‌سازی کد مدرسه — فقط ارقام */
export function normalizeSchoolLocalIdDigits(raw: unknown): string | null {
  const s = str(raw);
  if (!s) return null;
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of s) {
    const i = fa.indexOf(ch);
    if (i >= 0) out += String(i);
    else if (ch >= '0' && ch <= '9') out += ch;
  }
  if (out.length >= 4 && /^[0-9]+$/.test(out)) return out;
  return null;
}
