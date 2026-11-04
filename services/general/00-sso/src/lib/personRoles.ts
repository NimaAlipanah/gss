import { Op, WhereOptions } from 'sequelize';
import { IrOrgans, PersonOrganProfiles, Role, User } from '../models';
import type { UserAttributes } from '../models/User';

/** اولین مسیر از or_path (در upro ممکن است آرایه یا رشتهٔ "{IR2O2,O8}" باشد). */
export function firstPathFromOrPath(orPath: unknown): string {
  if (Array.isArray(orPath) && orPath.length > 0) return String(orPath[0]).trim();
  if (typeof orPath === 'string') {
    const trimmed = orPath.replace(/^\s*\{|\}\s*$/g, '').trim();
    const first = trimmed.split(',')[0]?.trim() ?? '';
    return first;
  }
  return '';
}

/**
 * نقش‌های `branch@path` از upro.person_organ_profiles + نقش‌های مستقیم user_roles
 * — همان منطقی که در /login و /me/:app برای ساخت لیست نقش‌های سشن استفاده می‌شود.
 */
export async function loadMergedRolesForPerson(personsUcid: string): Promise<string[]> {
  const user = await User.findOne({
    where: { persons_ucid: personsUcid, status: 1 } as WhereOptions<UserAttributes>,
    include: [{ model: Role, as: 'Roles', attributes: ['name'], through: { attributes: [] } }],
  });
  if (!user) return [];

  return loadAuthoritativeRolesForPerson(personsUcid);
}

/**
 * نقش‌های پایدار شخص از UPRO (+ نقش مستقیم SSO در صورت وجود)، مستقل از status کاربر SSO.
 * برای گیت امنیتی ورود نمایشی — هرگز به session.user.roles اعتماد نکن.
 */
export async function loadAuthoritativeRolesForPerson(personsUcid: string): Promise<string[]> {
  const id = String(personsUcid ?? '').trim();
  if (!id) return [];

  const personOrganProfilesList = await PersonOrganProfiles.findAll({
    where: {
      pr_rand_id: id,
      status: 1,
      start_date: { [Op.lte]: new Date() },
      end_date: {
        [Op.or]: [{ [Op.gte]: new Date() }, { [Op.is]: null }],
      },
    },
    include: [{ model: IrOrgans, as: 'IrOrgans', attributes: ['name', 'local_id'] }],
  });

  const profileRoleStrings = personOrganProfilesList
    .map((p) => {
      const branch = String(p.branch || '').trim();
      const path = firstPathFromOrPath(p.or_path);
      if (!branch || !path) return null;
      return `${branch}@${path}`;
    })
    .filter((r): r is string => r != null);

  const user = await User.findOne({
    where: { persons_ucid: id } as WhereOptions<UserAttributes>,
    include: [{ model: Role, as: 'Roles', attributes: ['name'], through: { attributes: [] } }],
  });
  const userWithRoles = user as (typeof user & { Roles?: Role[] }) | null;
  const directRoleNames =
    userWithRoles?.Roles?.map((r) => r.name).filter((n): n is string => Boolean(n)) ?? [];

  return [...new Set([...profileRoleStrings, ...directRoleNames])];
}

export function roleSpecFromNotation(role: string): string {
  return String(role || '').split('@')[0]?.trim() ?? '';
}

/**
 * مدیر اپ سامانه‌های یکپارچه — در انجمن همان «مدیر اپلیکیشن» است.
 * iam_apps.related_roles گاهی فقط spec قدیمی PTA را دارد و سوییچ ۴۰۰ می‌دهد.
 */
const PTA_CROSS_APP_MANAGER_SPECS = new Set([
  'apps.pre-register.roles.app-manager',
  'apps.internship.roles.app-manager',
  'apps.improvement.roles.app-manager',
  'apps.final.roles.app-manager',
]);

export function filterRolesForParentTeacherAssociation(
  allRoles: string[],
  listedBranchNames: readonly string[],
): string[] {
  const listed = new Set(
    listedBranchNames
      .map((name) => roleSpecFromNotation(name).toLowerCase())
      .filter(Boolean),
  );
  return allRoles.filter((role) => {
    const branch = roleSpecFromNotation(role).toLowerCase();
    if (!branch) return false;
    if (listed.has(branch)) return true;
    if (branch.startsWith('apps.parent-teacher-association.roles.')) return true;
    if (branch === 'roles.admin' || branch === 'roles.parent' || branch === 'roles.guardian') return true;
    return PTA_CROSS_APP_MANAGER_SPECS.has(branch);
  });
}

function hasRolesStudentBranch(roles: string[]): boolean {
  return roles.some((r) => roleSpecFromNotation(r) === 'roles.student');
}

/** دانش‌آموز UPRO — `roles.student@مسیر` (نه `roles.student` تزریقی SSO برای my.medu) */
export function hasUproStudentRole(roles: string[]): boolean {
  return roles.some((r) => roleSpecFromNotation(r) === 'roles.student' && r.includes('@'));
}

/**
 * پورتال پیش‌ثبت‌نام: هر شخص احرازشده بتواند پوستهٔ والد (داشبورد فرزندان) را ببیند.
 * base-entity/persons و children معمولاً فقط با `roles.student` از Gateway عبور می‌کنند.
 */
export function ensureParentStudentRole(roles: string[]): string[] {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  if (hasRolesStudentBranch(list)) return list;
  return ['roles.student', ...list];
}

/** نقش پیش‌فرض داوطلب improvement — همان مقدار impersonation و فرانت */
export const IMPROVEMENT_DEFAULT_GRADUATE_ROLE = 'apps.improvement.roles.graduate@IR2O2';

export function hasImprovementAppRole(roles: string[]): boolean {
  return roles.some((r) => {
    const branch = String(r).split('@')[0]?.trim() ?? '';
    return branch.startsWith('apps.improvement.roles.') || branch.startsWith('roles.admin');
  });
}

/**
 * آیا نقش داوطلب (`graduate@IR2O2`) باید تزریق شود؟
 * — نه فقط برای دانش‌آموز UPRO (`roles.student@…`)
 * — staff هم graduate می‌گیرد (کنار نقش پرسنلی) تا بتواند ثبت‌نام داوطلب انجام دهد
 * — `roles.student` بدون @ (تزریق SSO والدین) مانع تزریق نیست
 */
export function shouldInjectImprovementGraduateRole(uproRoles: string[]): boolean {
  const upro = uproRoles.map((r) => String(r || '').trim()).filter(Boolean);
  if (hasUproStudentRole(upro)) return false;
  return true;
}

/**
 * نقش داوطلب improvement — برای همهٔ غیردانش‌آموز UPRO (شامل staff).
 * منبع تصمیم: UPRO (`uproRoles`)؛ خروجی روی لیست نقش‌های فیلترشدهٔ اپ اعمال می‌شود.
 */
export function ensureImprovementGraduateRole(
  roles: string[],
  options?: { uproRoles?: string[] },
): string[] {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  const upro = (options?.uproRoles ?? list).map((r) => String(r || '').trim()).filter(Boolean);
  if (!shouldInjectImprovementGraduateRole(upro)) return list;
  if (list.includes(IMPROVEMENT_DEFAULT_GRADUATE_ROLE)) return list;
  return [...list, IMPROVEMENT_DEFAULT_GRADUATE_ROLE];
}

function hasReportCardGraduateRole(roles: readonly string[]): boolean {
  return roles.some((r) => {
    const b = roleSpecFromNotation(r).toLowerCase();
    return b === 'apps.improvement.roles.graduate' || b === 'apps.report-card.roles.graduate';
  });
}

function hasReportCardStaffRole(roles: readonly string[]): boolean {
  return roles.some((r) => {
    const b = roleSpecFromNotation(r);
    if (b === 'roles.admin' && r.includes('@')) return true;
    return b.startsWith('apps.report-card.roles.') && !b.includes('student') && !b.includes('graduate');
  });
}

/** کارنامه: پرسنل (مدیر/…) graduate می‌گیرد حتی کنار roles.student@ — برای سوییچ داوطلب. */
export function ensureReportCardGraduateRole(
  roles: string[],
  options?: { uproRoles?: string[] },
): string[] {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  if (hasReportCardGraduateRole(list)) return list;
  if (hasReportCardStaffRole(list)) {
    if (list.includes(IMPROVEMENT_DEFAULT_GRADUATE_ROLE)) return list;
    return [...list, IMPROVEMENT_DEFAULT_GRADUATE_ROLE];
  }
  return ensureImprovementGraduateRole(list, options);
}

export function isReportCardCandidateStoredRole(role: string): boolean {
  const full = String(role || '').trim();
  const spec = roleSpecFromNotation(full).toLowerCase();
  if (spec === 'apps.improvement.roles.graduate' || spec === 'apps.report-card.roles.graduate') return true;
  return spec === 'roles.student' && full.includes('@');
}

function pickPreferredIr2o2Role(candidates: string[]): string | null {
  if (!candidates.length) return null;
  return candidates.find((r) => r.endsWith('@IR2O2')) ?? candidates[0] ?? null;
}

/** activeRole پیش‌فرض improvement — دانش‌آموز UPRO، سپس staff، سپس graduate */
export function pickImprovementActiveRole(roles: string[]): string | null {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  const uproStudentRoles = list.filter((r) => roleSpecFromNotation(r) === 'roles.student' && r.includes('@'));
  if (uproStudentRoles.length) return pickPreferredIr2o2Role(uproStudentRoles);

  const improvementStaffRoles = list.filter((r) => {
    const branch = roleSpecFromNotation(r);
    if (branch === 'apps.improvement.roles.graduate') return false;
    return branch.startsWith('apps.improvement.roles.') || branch.startsWith('roles.admin');
  });
  if (improvementStaffRoles.length) {
    if (improvementStaffRoles.length === 1) return improvementStaffRoles[0]!;
    const order = (r: string): number => {
      const b = roleSpecFromNotation(r);
      if (b.includes('province')) return 0;
      if (b.includes('region') || b.includes('district')) return 1;
      if (b.startsWith('roles.admin')) return 2;
      if (b.includes('app-manager')) return 3;
      if (b.includes('hq')) return 4;
      return 5;
    };
    return [...improvementStaffRoles].sort((a, b) => order(a) - order(b))[0]!;
  }

  const graduateOnly = list.filter((r) => roleSpecFromNotation(r) === 'apps.improvement.roles.graduate');
  if (graduateOnly.length) return pickPreferredIr2o2Role(graduateOnly);

  return null;
}

/** activeRole کارنامه — مثل improvement: roles.student تزریقی را برنمی‌دارد؛ app-manager اول است. */
export function pickReportCardActiveRole(roles: string[]): string | null {
  const list = [...new Set(roles.map((r) => String(r || '').trim()).filter(Boolean))];
  const withoutInjected = list.filter((r) => r.toLowerCase() !== 'roles.student');
  const pool = withoutInjected.length ? withoutInjected : list;

  const appManager = pool.filter(
    (r) => roleSpecFromNotation(r).toLowerCase() === 'apps.report-card.roles.app-manager',
  );
  if (appManager.length) return pickPreferredIr2o2Role(appManager);

  const staff = pool.filter((r) => {
    const b = roleSpecFromNotation(r).toLowerCase();
    if (b.includes('student') || b.includes('graduate')) return false;
    return b.startsWith('apps.report-card.roles.') || (b === 'roles.admin' && r.includes('@'));
  });
  if (staff.length) {
    const order = (r: string): number => {
      const b = roleSpecFromNotation(r).toLowerCase();
      if (b.includes('hq-manager') || b.includes('.hq')) return 1;
      if (b.includes('province')) return 2;
      if (b.includes('region')) return 3;
      return 4;
    };
    return [...staff].sort((a, b) => order(a) - order(b))[0] ?? null;
  }

  const students = pool.filter((r) => roleSpecFromNotation(r) === 'roles.student' && r.includes('@'));
  if (students.length) return pickPreferredIr2o2Role(students);

  const graduates = pool.filter((r) => {
    const b = roleSpecFromNotation(r).toLowerCase();
    return b === 'apps.report-card.roles.graduate' || b === 'apps.improvement.roles.graduate';
  });
  if (graduates.length) return pickPreferredIr2o2Role(graduates);

  return pool[0] ?? null;
}

/** نقش‌های improvement فیلترشده را در session + activeRoleByApp نگه می‌دارد (ورود مستقیم = impersonation). */
export function mergeImprovementRolesIntoSession(
  sessionRoles: string[],
  improvementRoles: string[],
): string[] {
  const base = sessionRoles.map((r) => String(r || '').trim()).filter(Boolean);
  const merged = [...base];
  for (const role of improvementRoles) {
    if (role && !merged.includes(role)) merged.push(role);
  }
  return merged;
}
