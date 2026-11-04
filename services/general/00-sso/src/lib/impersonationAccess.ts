/**
 * گیت‌های خالص ورود نمایشی (بدون Express/DB) — نقش مؤثر فقط از منبع authoritative (UPRO/IAM پایدار).
 */
import { parseRoleNotation, organPathMatches } from './roleNotation';

/** branchهایی که هرگز نباید actor ورود نمایشی باشند — حتی اگر در کانفیگ اشتباه بیایند */
export const IMPERSONATION_DENIED_ACTOR_BRANCHES = new Set([
  'roles.student',
]);

export function sanitizeImpersonationAllowedActorBranches(branches: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of branches) {
    const branch = String(raw ?? '')
      .split('@')[0]
      ?.trim();
    if (!branch) continue;
    if (IMPERSONATION_DENIED_ACTOR_BRANCHES.has(branch)) continue;
    if (seen.has(branch)) continue;
    seen.add(branch);
    out.push(branch);
  }
  return out;
}

/** آیا نقش‌های authoritative شامل یکی از branchهای مجاز با orgPath مورد نیاز است. */
export function actorMatchesAllowed(
  actorRoles: string[],
  allowedBranches: string[],
  requiredOrgPath: string,
): { ok: boolean; matchedRole?: string } {
  const branchesSet = new Set(sanitizeImpersonationAllowedActorBranches(allowedBranches));
  if (branchesSet.size === 0) return { ok: false };

  for (const r of actorRoles) {
    const parsed = parseRoleNotation(r);
    if (!parsed) continue;
    if (IMPERSONATION_DENIED_ACTOR_BRANCHES.has(parsed.roleSpec)) continue;
    if (!branchesSet.has(parsed.roleSpec)) continue;
    if (!organPathMatches(parsed.organPath, requiredOrgPath)) continue;
    return { ok: true, matchedRole: r };
  }
  return { ok: false };
}

/** کد ملی/شناسه اتباع — ۸ تا ۱۲ رقم (نه همه صفر). */
export function isUsableImpersonationNationalId(natcodeDigits: string): boolean {
  const raw = String(natcodeDigits ?? '').replace(/\D/g, '');
  if (raw.length < 8 || raw.length > 12) return false;
  const n = normalizeImpersonationNationalId(raw);
  return Boolean(n) && !/^0+$/.test(n);
}

/** نرمال‌سازی برای lookup در persons.natcode — ≤۱۰ pad؛ ۱۱–۱۲ بدون برش. */
export function normalizeImpersonationNationalId(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 10) return digits.padStart(10, '0');
  if (digits.length <= 12) return digits;
  return digits.slice(0, 12);
}

/** اپ انجمن در impersonate/start و فیلتر لاگ. */
export const PTA_IMPERSONATION_APP = 'parent-teacher-association';

/**
 * مدیر سیستم انجمن — مشخصات خود انجمن و مدیر اپ سامانه‌هایی که در سوییچر به «مدیر اپلیکیشن» نگاشت می‌شوند.
 * نقش بدون مسیر (اعطای مستقیم IAM) ملی است.
 */
export const PTA_IMPERSONATION_ACTOR_SPECS = [
  'apps.parent-teacher-association.roles.app-manager',
  'apps.parent-teacher-association.roles.pta:app-manager',
  'apps.pre-register.roles.app-manager',
  'apps.internship.roles.app-manager',
  'apps.improvement.roles.app-manager',
  'apps.final.roles.app-manager',
] as const;

const PTA_PARENT_SESSION_SPECS = new Set(['roles.parent', 'roles.guardian']);

/** مسیر سازمان انجمن؛ فقط برای نقش نشست، نه نوشتن UPRO. */
export function ptaImpersonationOrgPath(raw: unknown): string | null {
  const path = String(raw ?? '').trim();
  if (!/^IR2[A-Za-z0-9]{1,80}$/.test(path)) return null;
  return path;
}

export function actorMayImpersonateParentTeacherAssociation(
  actorRoles: string[],
  requiredOrgPath: string,
): boolean {
  const need = String(requiredOrgPath || 'IR2O2').trim() || 'IR2O2';
  const specs = new Set<string>(PTA_IMPERSONATION_ACTOR_SPECS);
  for (const role of actorRoles) {
    const parsed = parseRoleNotation(role);
    if (!parsed || !specs.has(parsed.roleSpec)) continue;
    if (!parsed.organPath) return true;
    if (organPathMatches(parsed.organPath, need)) return true;
    if (need.startsWith(parsed.organPath)) return true;
  }
  return false;
}

function ownedParentNotation(roles: string[], branch: string): string | null {
  for (const role of roles) {
    const at = role.indexOf('@');
    if (at < 0) continue;
    if (role.slice(0, at).trim() !== branch) continue;
    if (!ptaImpersonationOrgPath(role.slice(at + 1))) continue;
    return role;
  }
  return null;
}

/** نقش ستادی/مدیر که از قبل روی خود شخص است — به ولی تبدیل نمی‌شود. */
function existingPtaStaffRole(roles: string[]): string | null {
  return (
    roles.find((role) => {
      const branch = role.split('@')[0] ?? '';
      return (
        branch.startsWith('apps.parent-teacher-association.roles.') || branch.startsWith('roles.admin')
      );
    }) ?? null
  );
}

/**
 * نقش‌های نشست هدف انجمن.
 * ولی: `roles.parent` یا `roles.parent@مدرسه` فقط داخل نشست جانشینی ساخته می‌شود (UPRO نوشته نمی‌شود).
 * نبود مدرسه جلسه را رد نمی‌کند؛ انجمن بعداً مدرسه را از هویت می‌خواند اگر فرزندی باشد.
 * نقش ستاد فقط اگر از قبل روی شخص باشد پذیرفته می‌شود.
 */
export function rolesForParentTeacherAssociationImpersonation(
  authoritativeRoles: string[],
  input: { schoolOrgPath?: string | null; requestedActiveRole?: string | null },
): { roles: string[]; activeRole: string | null; error?: string } {
  const roles = [
    ...new Set(authoritativeRoles.map((role) => String(role ?? '').trim()).filter(Boolean)),
  ];
  const requested = String(input.requestedActiveRole ?? '').trim();
  const requestedBranch = requested.split('@')[0]?.trim() ?? '';
  const requestedPath = requested.includes('@')
    ? requested.slice(requested.indexOf('@') + 1).trim()
    : '';
  const school =
    ptaImpersonationOrgPath(input.schoolOrgPath) || ptaImpersonationOrgPath(requestedPath);

  if (PTA_PARENT_SESSION_SPECS.has(requestedBranch) || (!requested && school)) {
    const branch = PTA_PARENT_SESSION_SPECS.has(requestedBranch) ? requestedBranch : 'roles.parent';
    const notation = school ? `${branch}@${school}` : ownedParentNotation(roles, branch) || branch;
    if (!roles.includes(notation)) roles.push(notation);
    return { roles, activeRole: notation };
  }

  if (!requested) {
    const staff = existingPtaStaffRole(roles);
    if (staff) return { roles, activeRole: staff };
    if (!roles.includes('roles.parent')) roles.push('roles.parent');
    return { roles, activeRole: 'roles.parent' };
  }

  if (!roles.includes(requested)) {
    return {
      roles,
      activeRole: null,
      error: 'نقش انتخاب‌شده برای این شخص در انجمن ثبت نشده است.',
    };
  }
  return { roles, activeRole: requested };
}

export function isSelfImpersonation(actorPersonsUcid: string, targetPersonsUcid: string): boolean {
  const a = String(actorPersonsUcid ?? '').trim();
  const t = String(targetPersonsUcid ?? '').trim();
  return Boolean(a && t && a === t);
}

/**
 * نقش‌های سشن هدف برای pre-register.
 * parentMode: فقط roles.student — هرگز نقش ستاد UPRO هدف یا نقش تزریقی staff.
 * غیر والد: فقط نقش‌های authoritative هدف (+ roles.student برای پورتال والد در صورت نیاز محصول).
 */
export function rolesForPreRegisterImpersonation(
  authoritativeRoles: string[],
  parentMode = false,
): string[] {
  const roles = [...new Set(authoritativeRoles.map((r) => String(r ?? '').trim()).filter(Boolean))];
  if (parentMode) {
    return ['roles.student'];
  }
  const hasPreregSurface = roles.some((r) => {
    const branch = r.split('@')[0]?.trim().toLowerCase() ?? '';
    return (
      branch.startsWith('apps.pre-register.roles.') ||
      branch.startsWith('roles.admin') ||
      branch.startsWith('roles.student')
    );
  });
  let out = hasPreregSurface ? [...roles] : [...roles, 'roles.student'];
  if (!out.some((r) => r.split('@')[0]?.trim() === 'roles.student')) {
    out = [...out, 'roles.student'];
  }
  return out;
}

/**
 * activeRole فقط اگر داخل نقش‌های هدف (authoritative / مشتق‌شده) باشد.
 * هرگز نقش IAM کاتالوگ را که شخص در UPRO ندارد تزریق نکن.
 */
export function resolveImpersonationActiveRole(input: {
  parentMode: boolean;
  requestedActiveRole?: string | null;
  targetRoles: string[];
  pickDefault: (roles: string[]) => string | null;
}): string | null {
  if (input.parentMode) return null;
  const requested = String(input.requestedActiveRole ?? '').trim();
  if (requested && input.targetRoles.includes(requested)) {
    return requested;
  }
  return input.pickDefault(input.targetRoles);
}

/** سشن مدعی نقش staff مجاز است ولی authoritative ندارد → آلودگی سشن. */
export function sessionClaimsForbiddenStaffPrivilege(input: {
  sessionRoles: string[];
  authoritativeRoles: string[];
  allowedActorBranches: string[];
  requiredOrgPath: string;
}): boolean {
  const sessionHit = actorMatchesAllowed(
    input.sessionRoles,
    input.allowedActorBranches,
    input.requiredOrgPath,
  );
  if (!sessionHit.ok) return false;
  const authHit = actorMatchesAllowed(
    input.authoritativeRoles,
    input.allowedActorBranches,
    input.requiredOrgPath,
  );
  return !authHit.ok;
}
