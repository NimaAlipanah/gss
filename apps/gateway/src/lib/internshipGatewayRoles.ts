import type { Request } from 'express';
import { parseRoleNotation } from './roleNotation';

function roleSpec(role: string): string {
  return String(role || '').split('@')[0]?.trim() ?? '';
}

function isStudentRoleNotation(role: string): boolean {
  return roleSpec(role) === 'roles.student';
}

export function isInternshipImpersonationSession(
  session: { impersonation?: { app?: string } } | null | undefined,
): boolean {
  return session?.impersonation?.app === 'internship';
}

type ImpersonationSessionSlice = {
  impersonation?: {
    app?: string;
    activeRole?: string | null;
    target?: { roles?: string[] };
  };
};

/**
 * نقش‌های مؤثر Gateway برای کارورزی — هم‌تراز /me/internship در ورود نمایشی.
 * seed از target.roles + تزریق activeRole تا api_access_rules و vocational filter درست عمل کنند.
 */
export function ensureInternshipGatewayRoles(
  roles: string[],
  session?: ImpersonationSessionSlice | null,
): string[] {
  const base = [...new Set((roles || []).map((r) => String(r || '').trim()).filter(Boolean))];
  const imp = session?.impersonation;
  if (imp?.app !== 'internship') return base;

  const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
  let merged = [...new Set([...seed, ...base])];

  const activeRole = imp.activeRole != null ? String(imp.activeRole).trim() : '';
  if (activeRole && !merged.includes(activeRole)) {
    merged = [...merged, activeRole];
  }

  const activeIsStudent = activeRole ? isStudentRoleNotation(activeRole) : false;
  const hasScopedStudent = merged.some((r) => isStudentRoleNotation(r) && r.includes('@'));
  if (activeIsStudent && !hasScopedStudent && activeRole.includes('@')) {
    merged = [activeRole, ...merged];
  }
  if (activeIsStudent && !merged.some((r) => isStudentRoleNotation(r))) {
    merged = ['roles.student', ...merged];
  }

  return merged;
}

function pickInternshipActiveRole(roles: string[], stored?: string | null): string | null {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  if (stored && list.includes(stored)) return stored;

  const studentScoped = list.filter((r) => isStudentRoleNotation(r) && r.includes('@'));
  if (studentScoped.length) {
    return studentScoped.find((r) => r.endsWith('@IR2O2')) ?? studentScoped[0] ?? null;
  }

  const internshipStaff = list.filter((r) => {
    const br = roleSpec(r);
    return br.startsWith('apps.internship.roles.') || br.startsWith('roles.admin');
  });
  if (internshipStaff.length === 1) return internshipStaff[0]!;
  return null;
}

export function resolveInternshipGatewayRoles(
  sessionRoles: string[],
  activeRoleByApp: string | null | undefined,
  session?: ImpersonationSessionSlice | null,
): { roles: string[]; activeRole: string | null } {
  const roles = ensureInternshipGatewayRoles(sessionRoles, session);
  const activeRole = pickInternshipActiveRole(roles, activeRoleByApp);
  return { roles, activeRole };
}

/** تست پایلوت کارورزی: APIهای ضروری ویزارد حتی وقتی UPRO نقش student را برنگرداند. */
export function internshipImpersonationMayAccessInternshipApis(
  req: Request,
  fullPath: string,
  method: string,
): boolean {
  if (!isInternshipImpersonationSession(req.session)) return false;
  const p = fullPath.startsWith('/') ? fullPath : `/${fullPath}`;
  if (!p.startsWith('/api/v1/internship')) return false;
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || 'GET').toUpperCase());
}

export function userHasInternshipStudentRole(userRoles: string[]): boolean {
  if (!Array.isArray(userRoles)) return false;
  return userRoles.some((r) => {
    const parsed = parseRoleNotation(r);
    return parsed?.roleSpec === 'roles.student';
  });
}
