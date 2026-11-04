import type { Request } from 'express';
import { parseRoleNotation } from './roleNotation';

export const ROLES_STUDENT = 'roles.student';

type QueryLike = Record<string, unknown> | undefined | null;

function normPath(fullPath: string): string {
  const p = fullPath.startsWith('/') ? fullPath : `/${fullPath}`;
  // بدون query string
  return p.split('?')[0] || p;
}

function queryParam(query: QueryLike, key: string): string {
  if (!query || typeof query !== 'object') return '';
  const raw = query[key];
  if (Array.isArray(raw)) return String(raw[0] ?? '').trim();
  if (raw == null) return '';
  return String(raw).trim();
}

/** لیست persons برای والد فقط با هویت دقیق — نه search/status/اسکن. */
export function personsListQueryAllowedForParent(query: QueryLike): boolean {
  const natcode = queryParam(query, 'natcode');
  const randId = queryParam(query, 'rand_id');
  if (!natcode && !randId) return false;
  if (queryParam(query, 'search')) return false;
  return true;
}

/**
 * مسیرهای base-entity که والد / roles.student از bypass Gateway اجازه دارند.
 * فقط GET؛ persons لیست فقط با natcode|rand_id؛ بدون write.
 */
export function isParentPreRegBaseEntityPath(
  fullPath: string,
  method: string,
  query?: QueryLike,
): boolean {
  const m = String(method || 'GET').toUpperCase();
  if (m !== 'GET') return false;

  const p = normPath(fullPath);
  if (!p.startsWith('/api/v1/base-entity/')) return false;

  // organs — خواندن برای ویزارد / قلمرو
  if (
    p.startsWith('/api/v1/base-entity/organs/by-paths') ||
    p.startsWith('/api/v1/base-entity/organs/details-by-paths') ||
    p.startsWith('/api/v1/base-entity/organs/by-local-ids') ||
    p.startsWith('/api/v1/base-entity/organs/hierarchy') ||
    p.startsWith('/api/v1/base-entity/organs/local-ids-by-paths') ||
    p.startsWith('/api/v1/base-entity/organs/school-profile') ||
    p.startsWith('/api/v1/base-entity/organs/vocational-check') ||
    p === '/api/v1/base-entity/organs' ||
    p === '/api/v1/base-entity/organs/'
  ) {
    return true;
  }
  if (p.startsWith('/api/v1/base-entity/organs/')) {
    return true;
  }

  // persons — لیست فقط با هویت
  if (p === '/api/v1/base-entity/persons' || p === '/api/v1/base-entity/persons/') {
    return personsListQueryAllowedForParent(query);
  }

  // lookupهای محصولی ویزارد
  if (
    p.startsWith('/api/v1/base-entity/persons/prereg-student-family') ||
    p.startsWith('/api/v1/base-entity/persons/totalschool-students/lookup') ||
    p.startsWith('/api/v1/base-entity/persons/display-names') ||
    p.startsWith('/api/v1/base-entity/persons/stats/')
  ) {
    return true;
  }

  // /persons/:id و زیرمسیرهای خواندنی
  if (p.startsWith('/api/v1/base-entity/persons/')) {
    return true;
  }

  return false;
}

export function isParentPreRegServicePath(fullPath: string): boolean {
  const p = normPath(fullPath);
  if (p.startsWith('/api/v1/student-pre-registration') || p.startsWith('/api/v1/flow-runtime')) {
    return true;
  }
  return p.startsWith('/api/v1/base-entity/persons') || p.startsWith('/api/v1/base-entity/organs');
}

export function roleSpecFromNotation(entry: string): string {
  const parsed = parseRoleNotation(entry);
  if (parsed?.roleSpec) return parsed.roleSpec;
  return String(entry || '').split('@')[0]?.trim() ?? '';
}

export function userHasRolesStudent(userRoles: string[]): boolean {
  if (!Array.isArray(userRoles)) return false;
  return userRoles.some((r) => roleSpecFromNotation(r) === ROLES_STUDENT);
}

/** همان منطق SSO login / external SSO — والد خالص بدون نقش پرسنلی پیش‌ثبت‌نام */
function hasPreRegisterAccessRole(userRoles: string[]): boolean {
  if (!Array.isArray(userRoles)) return false;
  return userRoles.some((r) => {
    const branch = String(r || '').split('@')[0]?.trim().toLowerCase() ?? '';
    return (
      branch.startsWith('apps.pre-register.roles.') ||
      branch.startsWith('roles.admin') ||
      branch.startsWith('roles.student')
    );
  });
}

/** جانشینی HQ با حالت «والد / سرپرست» (بدون activeRole IAM). */
export function isPreRegisterParentImpersonationSession(
  session: { impersonation?: { app?: string; activeRole?: string | null } } | null | undefined,
): boolean {
  const imp = session?.impersonation;
  if (!imp || imp.app !== 'pre-register') return false;
  const ar = imp.activeRole;
  return ar == null || String(ar).trim() === '';
}

export function isStaffPreRegRoleNotation(notation: string): boolean {
  return roleSpecFromNotation(notation) !== ROLES_STUDENT;
}

type ImpersonationSessionSlice = {
  user?: { roles?: string[]; id?: string | number };
  activeRoleByApp?: Record<string, string>;
  impersonation?: {
    original?: { id?: string | number; roles?: string[] };
  };
};

/** نقش فعال اپ — فقط نقش‌های مؤثر سشن هدف (نه نقش‌های actor در جانشینی). */
export function resolveActiveRoleByApp(
  session: ImpersonationSessionSlice | null | undefined,
  app: string | null | undefined,
  effectiveRoles: string[],
): string | undefined {
  if (!app || !session?.activeRoleByApp?.[app]) return undefined;
  const active = session.activeRoleByApp[app];
  if (effectiveRoles.includes(active)) return active;
  const userRoles = Array.isArray(session.user?.roles) ? session.user.roles : [];
  if (userRoles.includes(active)) return active;
  return undefined;
}

/**
 * نقش‌های مؤثر برای Gateway: در تست والد، roles.student همیشه حاضر است
 * (حتی اگر UPRO فقط نقش پرسنلی داشته باشد).
 */
export function ensureParentGatewayRoles(
  roles: string[],
  session?: { impersonation?: { app?: string; activeRole?: string | null; target?: { roles?: string[] } } } | null,
): string[] {
  const base = [...new Set((roles || []).map((r) => String(r || '').trim()).filter(Boolean))];
  const imp = session?.impersonation;
  if (imp?.app === 'pre-register') {
    const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
    let merged = [...new Set([...seed, ...base])];
    if (isPreRegisterParentImpersonationSession(session) && !userHasRolesStudent(merged)) {
      merged = [ROLES_STUDENT, ...merged];
    }
    return merged;
  }
  if (!userHasRolesStudent(base) && !hasPreRegisterAccessRole(base)) {
    return [ROLES_STUDENT, ...base];
  }
  return base;
}

export function parentStudentMayAccessBaseEntity(
  userRoles: string[],
  fullPath: string,
  method: string,
  query?: QueryLike,
): boolean {
  return userHasRolesStudent(userRoles) && isParentPreRegBaseEntityPath(fullPath, method, query);
}

/** تست پایلوت والد: APIهای ضروری ویزارد حتی وقتی قانون DB فقط نقش پرسنلی را پوشش نمی‌دهد. */
export function parentImpersonationMayAccessPreRegisterApis(req: Request, fullPath: string, method: string): boolean {
  if (!isPreRegisterParentImpersonationSession(req.session)) return false;
  if (isParentPreRegBaseEntityPath(fullPath, method, req.query as QueryLike)) return true;
  const p = normPath(fullPath);
  if (p.startsWith('/api/v1/student-pre-registration')) {
    return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || 'GET').toUpperCase());
  }
  if (p.startsWith('/api/v1/flow-runtime')) {
    return ['GET', 'POST', 'PUT', 'PATCH'].includes(String(method || 'GET').toUpperCase());
  }
  return false;
}
