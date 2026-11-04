/** هم‌راستا با improvementGatewayRoles — نقش محصول کارنامه برای پروکسی، نه roles.student تزریقی والد. */

export const REPORT_CARD_APP_MANAGER = 'apps.report-card.roles.app-manager';
export const IMPROVEMENT_GRADUATE_SPEC = 'apps.improvement.roles.graduate';

function roleSpec(role: string): string {
  return String(role || '').split('@')[0]?.trim() ?? '';
}

export function isInjectedParentStudentRole(role: string): boolean {
  return String(role || '').trim().toLowerCase() === 'roles.student';
}

/** مسیر سرویس کارنامه — نه /sso/me/report-card. */
export function isReportCardServicePath(pathStr: string): boolean {
  const p = `/${String(pathStr || '').split('?')[0]}`.replace(/\/{2,}/g, '/');
  if (p.includes('/api/v1/sso/') || p.includes('/sso/me/')) return false;
  if (p.includes('/api/v1/report-card')) return true;
  const rest = p.replace(/^\/api\/v1/, '');
  return (
    rest === '/my-profile' ||
    rest.startsWith('/my-profile/') ||
    rest === '/report-card' ||
    rest.startsWith('/report-card/')
  );
}

/** مثل ترمیم/کارورزی: اگر سشن نقش محصول کارنامه دارد، قانون IAM تنگ مسیر HQ را قطع نکند. */
export function reportCardSessionMayAccessApis(userRoles: string[], fullPath: string): boolean {
  if (!isReportCardServicePath(fullPath)) return false;
  const roles = (userRoles || []).map((r) => String(r || '').trim()).filter(Boolean);
  if (!roles.length) return false;
  if (roles.some((r) => isReportCardGatewayRole(r))) return true;
  return roles.some((r) => isInjectedParentStudentRole(r));
}

export function storedActiveRoleForApp(
  session:
    | {
        activeRoleByApp?: Record<string, string>;
        user?: { shadow?: { activeRoleByApp?: Record<string, string> } };
      }
    | null
    | undefined,
  app: string | null | undefined,
): string | undefined {
  if (!app) return undefined;
  const root = String(session?.activeRoleByApp?.[app] || '').trim();
  const shadow = String(session?.user?.shadow?.activeRoleByApp?.[app] || '').trim();
  if (root && !isInjectedParentStudentRole(root)) return root;
  if (shadow && !isInjectedParentStudentRole(shadow)) return shadow;
  return root || shadow || undefined;
}

export function isReportCardGatewayRole(role: string): boolean {
  const raw = String(role || '').trim();
  if (!raw || isInjectedParentStudentRole(raw)) return false;
  const br = roleSpec(raw).toLowerCase();
  if (br.startsWith('apps.report-card.roles.')) return true;
  if (br === IMPROVEMENT_GRADUATE_SPEC) return true;
  if (br.startsWith('apps.improvement.roles.') && (br.includes('province-sanjesh') || br.includes('region-sanjesh'))) {
    return true;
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
  if (b === REPORT_CARD_APP_MANAGER) return 0;
  if (b.includes('hq-manager') || b.includes('.hq')) return 1;
  if (b.includes('province')) return 2;
  if (b.includes('region')) return 3;
  if (b === 'roles.admin' || b.includes('school-manager')) return 4;
  return 5;
}

export function pickReportCardGatewayActiveRole(roles: string[]): string | null {
  const list = roles.map((r) => String(r || '').trim()).filter(isReportCardGatewayRole);
  if (!list.length) return null;
  const appManager = list.filter((r) => roleSpec(r).toLowerCase() === REPORT_CARD_APP_MANAGER);
  if (appManager.length) return pickPreferredIr2o2(appManager);

  const staff = list.filter((r) => {
    const b = roleSpec(r).toLowerCase();
    if (b.includes('student') || b.includes('graduate')) return false;
    return true;
  });
  if (staff.length) {
    return [...staff].sort((a, b) => staffOrder(a) - staffOrder(b))[0] ?? null;
  }

  const students = list.filter((r) => roleSpec(r).toLowerCase() === 'roles.student' && r.includes('@'));
  if (students.length) return pickPreferredIr2o2(students);

  const productStudent = list.filter((r) => roleSpec(r).toLowerCase() === 'apps.report-card.roles.student');
  if (productStudent.length) return pickPreferredIr2o2(productStudent);

  const graduates = list.filter((r) => {
    const b = roleSpec(r).toLowerCase();
    return b === 'apps.report-card.roles.graduate' || b === IMPROVEMENT_GRADUATE_SPEC;
  });
  if (graduates.length) return pickPreferredIr2o2(graduates);

  return list[0] ?? null;
}

/**
 * نقش‌های مؤثر کارنامه برای Gateway — مثل ترمیم:
 * کیف محصول (نه roles.student تزریقی) + نقش فعال ذخیره‌شده اگر مال همین اپ باشد.
 */
export function resolveReportCardGatewayRoles(
  sessionRoles: string[],
  activeRoleByApp: string | null | undefined,
): { roles: string[]; activeRole: string | null } {
  const session = [...new Set(sessionRoles.map((r) => String(r || '').trim()).filter(Boolean))];
  const filtered = session.filter(isReportCardGatewayRole);
  const storedRaw = String(activeRoleByApp || '').trim();
  const storedOk =
    Boolean(storedRaw) &&
    !isInjectedParentStudentRole(storedRaw) &&
    isReportCardGatewayRole(storedRaw);
  const stored = storedOk ? storedRaw : '';
  const roles = stored && !filtered.includes(stored) ? [...filtered, stored] : filtered;
  const activeRole = stored || pickReportCardGatewayActiveRole(roles);
  return { roles, activeRole };
}
