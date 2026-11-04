/** هم‌راستا با reportCardGatewayRoles — نقش‌های مؤثر تراز برای پروکسی Gateway. */

import { isInjectedParentStudentRole } from './reportCardGatewayRoles.js';

export const TARAZ_APP_MANAGER = 'apps.taraz.roles.app-manager';
export const TARAZ_DEFAULT_GRADUATE = 'apps.taraz.roles.graduate@IR2O2';

function roleSpec(role: string): string {
  return String(role || '').split('@')[0]?.trim() ?? '';
}

/** مسیر سرویس تراز — نه /sso/me/taraz. */
export function isTarazServicePath(pathStr: string): boolean {
  const p = `/${String(pathStr || '').split('?')[0]}`.replace(/\/{2,}/g, '/');
  if (p.includes('/api/v1/sso/') || p.includes('/sso/me/')) return false;
  if (p.includes('/api/v1/taraz')) return true;
  const rest = p.replace(/^\/api\/v1/, '');
  return rest === '/taraz' || rest.startsWith('/taraz/');
}

export function isTarazGatewayRole(role: string): boolean {
  const raw = String(role || '').trim();
  if (!raw || isInjectedParentStudentRole(raw)) return false;
  const br = roleSpec(raw).toLowerCase();
  if (br.startsWith('apps.taraz.roles.')) return true;
  if (br.startsWith('apps.report-card.roles.')) {
    if (br.includes('province-sanjesh') || br.includes('region-sanjesh')) return true;
    if (br.endsWith('.student') || br.endsWith('.graduate')) return true;
    return false;
  }
  if (br.startsWith('apps.improvement.roles.')) {
    if (br.includes('province-sanjesh') || br.includes('region-sanjesh')) return true;
    if (br.endsWith('.graduate')) return true;
    return false;
  }
  if (br === 'roles.admin' && raw.includes('@')) return true;
  if (br === 'roles.student' && raw.includes('@')) return true;
  return false;
}

function pickPreferredIr2o2(candidates: string[]): string | null {
  if (!candidates.length) return null;
  return candidates.find((r) => r.endsWith('@IR2O2')) ?? candidates[0] ?? null;
}

function staffOrder(role: string): number {
  const b = roleSpec(role).toLowerCase();
  if (b === TARAZ_APP_MANAGER) return 0;
  if (b.includes('taraz-admin')) return 1;
  if (b.includes('app-manager')) return 2;
  if (b.includes('.hq') || b === 'apps.taraz.roles.hq') return 3;
  if (b.includes('tech-expert') || b.includes('taraz-expert') || b.includes('exam-expert')) return 4;
  if (b.includes('regulation-expert') || b.includes('sanjesh-expert')) return 5;
  if (b.includes('province-sanjesh')) return 6;
  if (b.includes('region-sanjesh')) return 7;
  if (b === 'roles.admin' || b.includes('school-manager')) return 8;
  return 9;
}

export function pickTarazGatewayActiveRole(roles: string[]): string | null {
  const list = roles.map((r) => String(r || '').trim()).filter(isTarazGatewayRole);
  if (!list.length) return null;

  const appManager = list.filter((r) => roleSpec(r).toLowerCase() === TARAZ_APP_MANAGER);
  if (appManager.length) return pickPreferredIr2o2(appManager);

  const staff = list.filter((r) => {
    const b = roleSpec(r).toLowerCase();
    return !b.includes('student') && !b.endsWith('.graduate');
  });
  if (staff.length) {
    return [...staff].sort((a, b) => staffOrder(a) - staffOrder(b))[0] ?? null;
  }

  const tarazGrad = list.filter((r) => roleSpec(r).toLowerCase() === 'apps.taraz.roles.graduate');
  if (tarazGrad.length) return pickPreferredIr2o2(tarazGrad);

  const rcGrad = list.filter((r) => roleSpec(r).toLowerCase() === 'apps.report-card.roles.graduate');
  if (rcGrad.length) return pickPreferredIr2o2(rcGrad);

  const impGrad = list.filter((r) => roleSpec(r).toLowerCase() === 'apps.improvement.roles.graduate');
  if (impGrad.length) return pickPreferredIr2o2(impGrad);

  const students = list.filter((r) => roleSpec(r).toLowerCase() === 'roles.student' && r.includes('@'));
  if (students.length) return pickPreferredIr2o2(students);

  const tarazStudent = list.filter((r) => roleSpec(r).toLowerCase() === 'apps.taraz.roles.student');
  if (tarazStudent.length) return pickPreferredIr2o2(tarazStudent);

  return list[0] ?? null;
}

type TarazImpersonationSlice = {
  impersonation?: {
    app?: string;
    activeRole?: string | null;
    target?: { roles?: string[] };
  };
};

/** ورود نمایشی: target.roles + activeRole تزریق‌شده. */
export function ensureTarazGatewayRoles(
  roles: string[],
  session?: TarazImpersonationSlice | null,
): string[] {
  const base = [...new Set((roles || []).map((r) => String(r || '').trim()).filter(Boolean))];
  const imp = session?.impersonation;
  if (imp?.app !== 'taraz') return base;

  const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
  let merged = [...new Set([...seed, ...base])];
  const activeRole = imp.activeRole != null ? String(imp.activeRole).trim() : '';
  if (activeRole && !merged.includes(activeRole)) {
    merged = [...merged, activeRole];
  }
  return merged;
}

/**
 * نقش‌های مؤثر تراز — کیف محصول + activeRoleByApp (حتی خارج از UPRO هدف در جانشینی).
 */
export function resolveTarazGatewayRoles(
  sessionRoles: string[],
  activeRoleByApp: string | null | undefined,
  session?: TarazImpersonationSlice | null,
): { roles: string[]; activeRole: string | null } {
  const sessionMerged = ensureTarazGatewayRoles(sessionRoles, session);
  const filtered = sessionMerged.filter(isTarazGatewayRole);

  const storedRaw = String(activeRoleByApp || '').trim();
  const storedOk =
    Boolean(storedRaw) && !isInjectedParentStudentRole(storedRaw) && isTarazGatewayRole(storedRaw);

  const impRaw =
    session?.impersonation?.app === 'taraz'
      ? String(session.impersonation.activeRole || '').trim()
      : '';
  const impOk = Boolean(impRaw) && isTarazGatewayRole(impRaw);

  let roles = filtered;
  if (storedOk && !roles.includes(storedRaw)) roles = [...roles, storedRaw];
  if (impOk && !roles.includes(impRaw)) roles = [...roles, impRaw];

  const activeRole =
    (storedOk ? storedRaw : null) ||
    (impOk ? impRaw : null) ||
    pickTarazGatewayActiveRole(roles);

  return { roles, activeRole };
}

/** اگر IAM فقط roles.student تزریقی دارد ولی سشن نقش تراز دارد، api_access_rules را باز کن. */
export function tarazSessionMayAccessApis(userRoles: string[], fullPath: string): boolean {
  if (!isTarazServicePath(fullPath)) return false;
  const roles = (userRoles || []).map((r) => String(r || '').trim()).filter(Boolean);
  if (!roles.length) return false;
  if (roles.some((r) => isTarazGatewayRole(r))) return true;
  return roles.some((r) => isInjectedParentStudentRole(r));
}
