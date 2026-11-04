/**
 * دسترسی گزارش تحلیلی مجوز کارآموزی — اسکوپ استان/منطقه/ستاد
 * Fail-closed: نقش/مسیر نامعتبر = denied، نه ارتقا به HQ.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isInternshipAppManager, isInternshipHqExpert } from './hqAccess.js';
import {
  normalizeOrgPath,
  orgPathTier,
  orgPathWithinScope,
  provincePathFromOrgPath,
} from './orgPath.js';

export type TerritoryReportActor = 'hq' | 'province' | 'region' | 'denied';

export type TerritoryReportScopeMeta = {
  actor: TerritoryReportActor;
  orgPrefix: string | null;
  provincePath: string | null;
  regionPath: string | null;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function orgPathFromRoles(roles: string[]): string | null {
  for (const notation of roles) {
    const idx = notation.indexOf('@');
    if (idx < 0) continue;
    const org = notation.slice(idx + 1).trim();
    if (org) return org.replace(/^ir2o2/i, 'IR2O2');
  }
  return null;
}

const DENIED_SCOPE: TerritoryReportScopeMeta = {
  actor: 'denied',
  orgPrefix: null,
  provincePath: null,
  regionPath: null,
};

const DENIED_MESSAGE = 'دسترسی گزارش قلمرویی برای نقش یا مسیر سازمانی شما تعریف نشده است';

export function assertInternshipTerritoryPathsAllowed(
  req: AuthenticatedRequest,
  filters: { provincePath?: string; regionPath?: string; schoolCode?: string },
): { ok: true } | { ok: false; status: number; message: string } {
  const scope = resolveTerritoryReportScope(req);
  if (scope.actor === 'denied') {
    return {
      ok: false,
      status: 403,
      message: DENIED_MESSAGE,
    };
  }
  if (scope.actor === 'hq') return { ok: true };
  if (!scope.orgPrefix) {
    return { ok: false, status: 403, message: 'قلمرو سازمانی برای گزارش مشخص نیست' };
  }

  const orgPrefix = str(scope.orgPrefix);
  const orgLower = orgPrefix.toLowerCase();
  const provincePath = str(filters.provincePath);
  const regionPath = str(filters.regionPath);
  const schoolCode = normalizeOrgPath(filters.schoolCode);

  if (schoolCode) {
    if (!orgPathWithinScope(schoolCode, orgPrefix) && schoolCode.toLowerCase() !== orgLower) {
      return { ok: false, status: 403, message: 'مدرسه انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
  }

  if (scope.actor === 'province') {
    if (provincePath && provincePath.toLowerCase() !== orgLower && !provincePath.toLowerCase().startsWith(`${orgLower}/`)) {
      return { ok: false, status: 403, message: 'استان انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
    if (regionPath && !regionPath.toLowerCase().startsWith(orgLower)) {
      return { ok: false, status: 403, message: 'منطقهٔ انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
    return { ok: true };
  }

  // region actor — استان والد را با segment-split استخراج کن؛
  // اگر کلاینت مسیر منطقه/مدرسه را اشتباهاً به‌عنوان provincePath فرستاد، استان مشتق‌شده را مقایسه کن.
  if (provincePath) {
    const provFromOrg = provincePathFromOrgPath(orgPrefix);
    const submittedProv =
      provincePathFromOrgPath(provincePath) || normalizeOrgPath(provincePath);
    if (
      provFromOrg &&
      submittedProv &&
      submittedProv.toLowerCase() !== provFromOrg.toLowerCase()
    ) {
      return { ok: false, status: 403, message: 'استان انتخابی خارج از محدودهٔ دسترسی شماست' };
    }
  }
  if (regionPath && regionPath.toLowerCase() !== orgLower && !regionPath.toLowerCase().startsWith(`${orgLower}/`)) {
    return { ok: false, status: 403, message: 'منطقهٔ انتخابی خارج از محدودهٔ دسترسی شماست' };
  }
  return { ok: true };
}

const INTERNSHIP_HQ_ROLE_RE = /apps\.internship\.roles\.hq(?:-expert)?(?:@|$)/i;

function internshipRoleNotations(req: AuthenticatedRequest): string[] {
  const fromUser = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return [...new Set([...fromUser, ...roleNotationsFromRequest(req)])];
}

export function resolveTerritoryReportScope(req: AuthenticatedRequest): TerritoryReportScopeMeta {
  const roles = internshipRoleNotations(req);
  if (isInternshipAppManager(req) || isInternshipHqExpert(req)) {
    return { actor: 'hq', orgPrefix: null, provincePath: null, regionPath: null };
  }

  const hasHq = roles.some(
    (r) => INTERNSHIP_HQ_ROLE_RE.test(r) || /(?:^|[.\-])roles\.hq(?:-expert)?(?:@|$)/i.test(r),
  );
  if (hasHq) {
    return { actor: 'hq', orgPrefix: null, provincePath: null, regionPath: null };
  }

  const organPath = orgPathFromRoles(roles);
  if (organPath) {
    const tier = orgPathTier(organPath);
    if (tier === 'hq') {
      return { actor: 'hq', orgPrefix: null, provincePath: null, regionPath: null };
    }
    if (tier === 'province') {
      return { actor: 'province', orgPrefix: organPath, provincePath: organPath, regionPath: null };
    }
    if (tier === 'region') {
      return {
        actor: 'region',
        orgPrefix: organPath,
        provincePath: provincePathFromOrgPath(organPath),
        regionPath: organPath,
      };
    }
    // مسیر مدرسه / ناشناخته با نقش کارشناس → deny (نه HQ)
    return DENIED_SCOPE;
  }

  return DENIED_SCOPE;
}

/** برای middleware: اگر اسکوپ denied باشد، analytics نباید با orgPrefix=null مثل HQ باز شود. */
export function assertTerritoryReportScopeUsable(
  req: AuthenticatedRequest,
): { ok: true; scope: TerritoryReportScopeMeta } | { ok: false; status: number; message: string } {
  const scope = resolveTerritoryReportScope(req);
  if (scope.actor === 'denied') {
    return { ok: false, status: 403, message: DENIED_MESSAGE };
  }
  return { ok: true, scope };
}

/**
 * اسکوپ نشست و drill استان را با AND اعمال می‌کند — هرگز provinceOrgPath جایگزین territoryOrgPrefix نمی‌شود.
 * HQ (بدون نشست): فقط drill؛ کارشناس: نشست همیشه؛ drill فقط اگر با نشست فرق داشته باشد.
 */
export function buildSessionAndDrillTerritorySql(
  schoolKeyExpr: string,
  opts: { territoryOrgPrefix?: string | null; provinceOrgPath?: string | null },
  paramIndex: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const session = String(opts.territoryOrgPrefix ?? '').trim();
  const drill = String(opts.provinceOrgPath ?? '').trim();
  const params: unknown[] = [];
  let sql = '';
  let p = paramIndex;
  if (session) {
    sql += ` AND ${schoolKeyExpr} ILIKE ($${p}::text || '%')`;
    params.push(session);
    p += 1;
  }
  if (drill && drill.toLowerCase() !== session.toLowerCase()) {
    sql += ` AND ${schoolKeyExpr} ILIKE ($${p}::text || '%')`;
    params.push(drill);
    p += 1;
  }
  return { sql, params, nextParam: p };
}

function roleNotationsFromRequest(req: AuthenticatedRequest): string[] {
  const rh = String(req.headers?.['x-user-roles'] ?? '').trim();
  const branch = String(req.user?.role?.branch ?? '').trim();
  const parts = [...rh.split(','), branch].map((s) => s.trim()).filter(Boolean);
  return [...new Set(parts)];
}

function isInternshipTerritoryStaff(req: AuthenticatedRequest): boolean {
  return internshipRoleNotations(req).some((r) =>
    /apps\.internship\.roles\.(hq(?:-expert)?|province-expert|region-expert)(?:@|$)/i.test(r),
  );
}

export function userCanViewInternshipAnalytics(req: AuthenticatedRequest): boolean {
  if (!req.user?.id) return false;
  if (isInternshipAppManager(req)) return true;
  if (isInternshipTerritoryStaff(req)) return true;
  return false;
}
