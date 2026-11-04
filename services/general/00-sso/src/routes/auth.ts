import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { User, Role, PersonsContacts, FrontendAccessSection, ImpersonationLog } from '../models';
import { ssoSequelize } from '../config/database';
import { Op, QueryTypes, WhereOptions } from 'sequelize';
import { UserAttributes } from '../models/User';
import { organPathMatches, userRolesMatchAllowedRoles } from '../lib/roleNotation';
import { ensureParentStudentRole, ensureImprovementGraduateRole, ensureReportCardGraduateRole, filterRolesForParentTeacherAssociation, IMPROVEMENT_DEFAULT_GRADUATE_ROLE, isReportCardCandidateStoredRole, loadMergedRolesForPerson, mergeImprovementRolesIntoSession, pickImprovementActiveRole, pickReportCardActiveRole, shouldInjectImprovementGraduateRole } from '../lib/personRoles';
import { filterInternshipRolesForAccessWithMeta } from '../lib/internshipRoleAccess';
import {
  buildPublicAuthConfig,
  isPasswordLoginEnabled,
  PASSWORD_LOGIN_DISABLED_MESSAGE_FA,
} from '../lib/authConfig';
import { enrichAppRolesWithIamTitles } from '../lib/resolveIamRoleDisplayTitle';

const router = Router();

/**
 * اگر سشن impersonation فعال است و TTL گذشته باشد، آن را خاتمه می‌دهد و session.user
 * را به کاربر اصلی برمی‌گرداند. خروجی: { expired: boolean }.
 * این تابع روی هر /me و /me/:appName اجرا می‌شود تا فرانت همیشه وضعیت درست را ببیند.
 */
async function expireImpersonationIfNeeded(req: Request): Promise<{ expired: boolean }> {
  const imp = req.session?.impersonation;
  if (!imp) return { expired: false };
  const expiresAt = new Date(imp.expiresAt).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt > Date.now()) return { expired: false };

  try {
    const row = await ImpersonationLog.findByPk(imp.logId);
    if (row && !row.ended_at) {
      await row.update({ ended_at: new Date(), end_reason: 'ttl_expired' });
    }
  } catch (e) {
    console.error('expireImpersonationIfNeeded log update failed:', e);
  }

  req.session.user = {
    row_id: imp.original.row_id,
    id: imp.original.id,
    contact: {},
    username: imp.original.username,
    displayName: imp.original.displayName,
    roles: imp.original.roles,
  };
  req.session.activeRoleByApp = imp.original.activeRoleByApp ? { ...imp.original.activeRoleByApp } : {};
  delete req.session.impersonation;

  await new Promise<void>((resolve) => req.session.save(() => resolve()));
  return { expired: true };
}

/** بستهٔ امن وضعیت impersonation برای انتشار در پاسخ /me. */
function impersonationStatusForResponse(
  session: import('express-session').SessionData,
): null | {
  active: true;
  app: string;
  activeRole: string | null;
  startedAt: string;
  expiresAt: string;
  ttlMinutes: number;
  target: { id: string; username: string; displayName: string; natcode: string; roles: string[] };
  original: { id: string; displayName: string };
} {
  const imp = session.impersonation;
  if (!imp) return null;
  return {
    active: true,
    app: imp.app,
    activeRole: imp.activeRole,
    startedAt: imp.startedAt,
    expiresAt: imp.expiresAt,
    ttlMinutes: imp.ttlMinutes,
    target: {
      id: imp.target.id,
      username: imp.target.username,
      displayName: imp.target.displayName,
      natcode: imp.target.natcode,
      roles: imp.target.roles,
    },
    original: { id: imp.original.id, displayName: imp.original.displayName },
  };
}

function saveSessionPromise(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

/** به‌روزرسانی session.user.roles از UPRO + نقش‌های مستقیم (بدون نیاز به لاگین مجدد). */
async function refreshSessionRolesFromUpro(req: Request): Promise<void> {
  const sessionUser = req.session?.user;
  if (!sessionUser?.id) return;
  try {
    const imp = req.session?.impersonation;
    const uproMerged = await loadMergedRolesForPerson(String(sessionUser.id));
    let merged = uproMerged;
    if (imp?.app === 'pre-register') {
      const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
      merged = [...new Set([...seed, ...uproMerged])];
      if (imp.activeRole && !merged.includes(imp.activeRole)) {
        /** تست نمایشی با نقش staff خالص — بدون roles.student */
        merged = [...merged.filter((r) => r !== 'roles.student'), imp.activeRole];
      } else if (imp.activeRole == null) {
        merged = ensureParentStudentRole(merged);
      }
    } else if (imp?.app === 'improvement') {
      /** ورود نمایشی improvement: نقش IAM تزریق‌شده (مثلاً graduate@IR2O2) حفظ شود — UPRO خالی کافی است. */
      const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
      merged = [...new Set([...seed, ...uproMerged])];
      if (imp.activeRole && !merged.includes(imp.activeRole)) {
        merged = [...merged, imp.activeRole];
      }
    } else if (imp?.app === 'internship') {
      /** ورود نمایشی کارورزی: seed + activeRole مثل improvement تا Gateway 403 ندهد. */
      const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
      merged = [...new Set([...seed, ...uproMerged])];
      if (imp.activeRole && !merged.includes(imp.activeRole)) {
        merged = [...merged, imp.activeRole];
      }
    } else if (imp?.app === 'parent-teacher-association') {
      /** ورود نمایشی انجمن: نقش ولی@مدرسه فقط در نشست است و با تازه‌سازی UPRO پاک نشود. */
      const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
      merged = [...new Set([...seed, ...uproMerged])];
      if (imp.activeRole && !merged.includes(imp.activeRole)) {
        merged = [...merged, imp.activeRole];
      }
    } else {
      /** ورود عادی (my.medu.ir و …): والد/فرزندان برای همهٔ اشخاص، حتی با نقش staff */
      merged = ensureParentStudentRole(uproMerged);
      if (shouldInjectImprovementGraduateRole(uproMerged)) {
        merged = ensureImprovementGraduateRole(merged, { uproRoles: uproMerged });
      } else {
        merged = merged.filter((r) => r !== IMPROVEMENT_DEFAULT_GRADUATE_ROLE);
      }
    }
    if (req.session?.user) {
      req.session.user.roles = merged;
      await saveSessionPromise(req);
    }
  } catch (e) {
    console.error('refreshSessionRolesFromUpro', e);
  }
}

function hasPreRegisterAccessRole(roles: string[]): boolean {
  return roles.some((r) => {
    const branch = String(r || '').split('@')[0]?.trim().toLowerCase() ?? '';
    return (
      branch.startsWith('apps.pre-register.roles.') ||
      branch.startsWith('roles.admin') ||
      branch.startsWith('roles.student')
    );
  });
}

/**
 * GET /api/v1/sso/auth-config
 * تنظیمات عمومی ورود برای mf-sso (بدون احراز هویت).
 */
router.get('/auth-config', (_req: Request, res: Response) => {
  res.json({ ok: true, data: buildPublicAuthConfig() });
});

/**
 * POST /api/v1/sso/login
 * بدن: { cellphone, password }
 * در صورت موفقیت session در Redis ذخیره و کوکی _lsr ارسال می‌شود.
 */
router.post('/login', async (req: Request, res: Response) => {
  if (!isPasswordLoginEnabled()) {
    return res.status(403).json({
      success: false,
      error: PASSWORD_LOGIN_DISABLED_MESSAGE_FA,
      code: 'PASSWORD_LOGIN_DISABLED',
    });
  }

  try {
    const { cellphone, password } = req.body as { cellphone?: string; password?: string };
    if (!cellphone || !password) {
      return res.status(400).json({ success: false, error: 'نام کاربری و رمز عبور الزامی است.' });
    }

    const personContact = await PersonsContacts.findOne({
      where: { type: 'cellphone', value: cellphone, isverif: true, status: 1 },
    });

    if (!personContact) {
      return res.status(401).json({ success: false, error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    const user = await User.findOne({
      where: { persons_ucid: personContact.rand_id, status: 1 } as WhereOptions<UserAttributes>,
      include: [{ model: Role, as: 'Roles', attributes: ['name'], through: { attributes: [] } }],
    });



    if (!user) {
      return res.status(401).json({ success: false, error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    const prRand = String(personContact.rand_id ?? '');
    if (!prRand) {
      return res.status(401).json({ success: false, error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }
    const roles = ensureParentStudentRole(await loadMergedRolesForPerson(prRand));

    const displayName = user.display_name ?? user.persons_ucid;

    req.session.user = {
      row_id: user.id,
      id: user.persons_ucid,
      contact: { [personContact.type as 'cellphone' || 'email']: personContact.value ?? '' },
      username: user.persons_ucid,
      displayName,
      roles,
    };


    return req.session.save((err) => {
      if (err) {
        console.error('Session save error:', err);
        return res.status(500).json({ success: false, error: 'خطای سرور.' });
      }
      return res.status(201).json({
        success: true,
        user: {
          id: user.persons_ucid,
          contact: { type: personContact.type, value: personContact.value },
          username: user.persons_ucid,
          displayName,
          roles,
        },
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: 'خطای سرور.' });
  }
});

/**
 * POST /api/v1/sso/refresh
 * اگر session معتبر باشد فقط موفقیت برمی‌گرداند (session در Redis تمدید می‌شود).
 */
router.post('/refresh', (req: Request, res: Response) => {
  if (req.session?.user) {
    return res.status(200).json({ success: true });
  }
  return res.status(401).json({ success: false, error: 'سشن معتبر یافت نشد.' });
});

/**
 * POST /api/v1/sso/logout
 * session از Redis حذف و کوکی پاک می‌شود.
 */
router.post('/logout', (req: Request, res: Response) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout session destroy error:', err);
      return res.status(500).json({ success: false, error: 'خطای سرور.' });
    }
    res.clearCookie('_lsr', { path: '/', httpOnly: true });
    return res.status(200).json({ success: true });
  });
});

/**
 * GET /api/v1/sso/me
 * اطلاعات کاربر جاری از session (Redis) برمی‌گردد. در صورت فعال‌بودن جانشینی،
 * session.user همان کاربر هدف است و یک کلید impersonation هم در پاسخ افزوده می‌شود.
 */
router.get('/me', async (req: Request, res: Response) => {
  if (!req.session?.user?.username?.length) {
    return res.status(401).json({ success: false, error: 'سشن معتبر یافت نشد.' });
  }
  await expireImpersonationIfNeeded(req);
  const imp = impersonationStatusForResponse(req.session);
  return res.status(200).json({ ...req.session.user, impersonation: imp });
});


function isPreRegisterParentImpersonationSession(
  session: import('express-session').SessionData | undefined,
): boolean {
  const imp = session?.impersonation;
  if (!imp || imp.app !== 'pre-register') return false;
  const ar = imp.activeRole;
  return ar == null || String(ar).trim() === '';
}

/** Gateway نقش فعال را در session.activeRoleByApp ذخیره می‌کند؛ نسخهٔ قدیمی در user.shadow.activeRoleByApp بود */
function getMergedActiveRoleByApp(session: import('express-session').SessionData & { activeRoleByApp?: Record<string, string> }): Record<string, string> {
  const shadowMap = session.user?.shadow?.activeRoleByApp;
  const rootMap = session.activeRoleByApp;
  return {
    ...(shadowMap && typeof shadowMap === 'object' ? shadowMap : {}),
    ...(rootMap && typeof rootMap === 'object' ? rootMap : {}),
  };
}

async function persistImprovementSessionState(
  req: Request,
  filteredRoles: string[],
  activeRole: string | null,
): Promise<void> {
  if (!req.session?.user || !activeRole) return;
  req.session.user.roles = mergeImprovementRolesIntoSession(
    Array.isArray(req.session.user.roles) ? req.session.user.roles : [],
    filteredRoles,
  );
  if (!req.session.activeRoleByApp) req.session.activeRoleByApp = {};
  req.session.activeRoleByApp.improvement = activeRole;
  await saveSessionPromise(req);
}

async function persistReportCardSessionState(req: Request, activeRole: string): Promise<void> {
  if (!req.session || !activeRole) return;
  if (!req.session.activeRoleByApp) req.session.activeRoleByApp = {};
  req.session.activeRoleByApp['report-card'] = activeRole;
  await saveSessionPromise(req);
}

/** بخش دوم برنچ = اسکوپ اپ (مثلاً apps.<scope>.roles.xxx → scope) */
function getBranchScope(roleNotation: string): string {
  const branch = roleNotation.split('@')[0] || '';
  const parts = branch.split('.');
  return parts[1] ?? '';
}

/**
 * نقش‌های سشن را به نقش‌های مرتبط با یک اپ فیلتر می‌کند (همان منطق /me/:app و visible-sections).
 */
async function filterSessionRolesForApp(
  allRoles: string[],
  appName: string,
  context?: {
    personId?: string;
    uproRoles?: string[];
    internshipAccess?: { code?: string; message?: string } | null;
  },
): Promise<string[]> {
  if (appName === 'exam-centers') {
    return allRoles.filter((r) => {
      if (!r || !r.includes('@')) return false;
      const scope = getBranchScope(r);
      return scope === 'final' || scope === 'exam-centers' || scope === 'exam_centers';
    });
  }
  if (appName === 'workflow') {
    return allRoles.filter((r) => Boolean(r && r.includes('@') && getBranchScope(r) === 'workflow'));
  }
  if (appName === 'pre-register') {
    const dbBranches = new Set<string>();
    try {
      const result = await getAppRoles(appName);
      for (const rr of result.roles ?? []) {
        if (typeof rr.name === 'string') dbBranches.add(rr.name.split('@')[0]);
      }
    } catch {
      /* ignore */
    }
    const filtered = allRoles.filter((r) => {
      if (!r || typeof r !== 'string') return false;
      const br = r.split('@')[0]?.trim() ?? '';
      if (!br) return false;
      if (dbBranches.has(br)) return true;
      if (getBranchScope(r) === 'pre-register') return true;
      /** بعضی دیتابیس‌ها branch را بدون پیشوند apps ذخیره می‌کنند: pre-register.roles.* */
      if (br.includes('pre-register.roles')) return true;
      if (br.startsWith('roles.admin')) return true;
      if (br.startsWith('roles.student')) return true;
      return false;
    });
    return ensureParentStudentRole(filtered);
  }

  if (appName === 'internship') {
    const dbBranches = new Set<string>();
    try {
      const result = await getAppRoles(appName);
      for (const rr of result.roles ?? []) {
        if (typeof rr.name === 'string') dbBranches.add(rr.name.split('@')[0]);
      }
    } catch {
      /* ignore */
    }
    const filtered = allRoles.filter((r) => {
      if (!r || typeof r !== 'string') return false;
      const br = r.split('@')[0]?.trim() ?? '';
      /** roles.student / roles.admin بدون @ (تزریق pre-reg) در کارورزی معتبر نیست */
      if (!br || !r.includes('@')) return false;
      if (dbBranches.has(br)) return true;
      if (getBranchScope(r) === 'internship') return true;
      if (br.includes('internship.roles')) return true;
      if (br.startsWith('roles.admin')) return true;
      if (br.startsWith('roles.student')) return true;
      return false;
    });
    const access = await filterInternshipRolesForAccessWithMeta(
      String(context?.personId ?? ''),
      filtered,
    );
    if (context) {
      context.internshipAccess = access.denial.deny
        ? { code: access.denial.code, message: access.denial.message }
        : null;
    }
    return access.roles;
  }

  if (appName === 'improvement') {
    const dbBranches = new Set<string>();
    try {
      const result = await getAppRoles(appName);
      for (const rr of result.roles ?? []) {
        if (typeof rr.name === 'string') dbBranches.add(rr.name.split('@')[0]);
      }
    } catch {
      /* ignore */
    }
    let uproRoles = context?.uproRoles;
    if (!uproRoles && context?.personId) {
      try {
        uproRoles = await loadMergedRolesForPerson(context.personId);
      } catch {
        uproRoles = [];
      }
    }
    const uproMerged = uproRoles ?? [];
    const filtered = allRoles.filter((r) => {
      if (!r || typeof r !== 'string') return false;
      const br = r.split('@')[0]?.trim() ?? '';
      if (!br || !r.includes('@')) return false;
      if (dbBranches.has(br)) return true;
      if (getBranchScope(r) === 'improvement') return true;
      if (br.includes('improvement.roles')) return true;
      if (br.startsWith('roles.admin')) return true;
      if (br.startsWith('roles.student')) return true;
      if (br.startsWith('apps.improvement.roles.graduate')) return true;
      return false;
    });
    return ensureImprovementGraduateRole(filtered, { uproRoles: uproMerged });
  }

  if (appName === 'report-card') {
    const dbBranches = new Set<string>();
    try {
      const result = await getAppRoles(appName);
      for (const rr of result.roles ?? []) {
        if (typeof rr.name === 'string') dbBranches.add(rr.name.split('@')[0]);
      }
    } catch {
      /* ignore */
    }
    const filtered = allRoles.filter((r) => {
      if (!r || typeof r !== 'string') return false;
      const br = r.split('@')[0]?.trim() ?? '';
      if (!br) return false;
      if (br === 'roles.student' && !r.includes('@')) return false;
      if (dbBranches.has(br)) return true;
      if (br.startsWith('apps.report-card.roles.')) return true;
      if (br === 'apps.improvement.roles.graduate') return true;
      if (br.startsWith('roles.admin') && r.includes('@')) return true;
      if (br === 'roles.student' && r.includes('@')) return true;
      return false;
    });
    return ensureReportCardGraduateRole(filtered, { uproRoles: context?.uproRoles ?? [] });
  }

  if (appName === 'myprofile') {
    const dbBranches = new Set<string>();
    try {
      const result = await getAppRoles(appName);
      for (const rr of result.roles ?? []) {
        if (typeof rr.name === 'string') dbBranches.add(rr.name.split('@')[0]);
      }
    } catch {
      /* ignore */
    }
    return allRoles.filter((r) => {
      if (!r || typeof r !== 'string') return false;
      const br = r.split('@')[0]?.trim() ?? '';
      if (!br || !r.includes('@')) return false;
      if (dbBranches.has(br)) return true;
      if (getBranchScope(r) === 'myprofile') return true;
      if (br.includes('myprofile.roles')) return true;
      /** پرسنل — نقش عمومی مدیریت/کارمند در UPRO */
      if (br.startsWith('roles.admin')) return true;
      if (br.startsWith('roles.expert')) return true;
      if (br.startsWith('roles.teacher')) return true;
      return false;
    });
  }

  if (appName === 'planning') {
    const dbBranches = new Set<string>();
    try {
      const result = await getAppRoles(appName);
      for (const rr of result.roles ?? []) {
        if (typeof rr.name === 'string') dbBranches.add(rr.name.split('@')[0]);
      }
    } catch {
      /* ignore */
    }
    return allRoles.filter((r) => {
      if (!r || typeof r !== 'string') return false;
      const br = r.split('@')[0]?.trim() ?? '';
      if (!br || !r.includes('@')) return false;
      if (dbBranches.has(br)) return true;
      if (getBranchScope(r) === 'planning') return true;
      if (br.includes('planning.roles')) return true;
      if (br.startsWith('roles.admin')) return true;
      return false;
    });
  }

  if (appName === 'parent-teacher-association') {
    let listed: string[] = [];
    try {
      const result = await getAppRoles(appName);
      listed = (result?.roles ?? [])
        .map((roleRow) => (typeof roleRow?.name === 'string' ? roleRow.name : ''))
        .filter((name) => name.length > 0);
    } catch (err) {
      console.error('SSO filterSessionRolesForApp parent-teacher-association:', err);
    }
    return filterRolesForParentTeacherAssociation(allRoles, listed);
  }

  let filteredRoles: string[] = allRoles;
  try {
    const result = await getAppRoles(appName);
    if (result) {
      const appRoleNames = Array.isArray(result.roles)
        ? result.roles.map((roleRow) => (typeof roleRow?.name === 'string' ? roleRow.name.split('@')[0] : '')).filter((n) => n.length > 0)
        : [];

      filteredRoles = allRoles.filter((r) => appRoleNames.includes(r.split('@')[0]));
    }
  } catch (err) {
    console.error('SSO filterSessionRolesForApp error:', err);
  }
  return filteredRoles;
}

async function getAppRoles(appName: string) {
  if (appName === 'exam-centers') {
    const roles = await Role.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: 'apps.final%' } },
          { name: { [Op.like]: 'apps.exam-center%' } },
        ],
      },
      order: [['name', 'ASC']],
    });
    return {
      app: appName,
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        title: r.title,
        description: r.description,
      })),
    };
  }

  if (appName === 'pre-register') {
    const roles = await Role.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: 'apps.pre-register%' } },
          { name: { [Op.like]: 'pre-register%' } },
          { name: { [Op.like]: 'roles.admin%' } },
        ],
      },
      order: [['name', 'ASC']],
    });
    const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
      'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
      { replacements: { name: appName }, type: QueryTypes.SELECT },
    );
    const appRow = Array.isArray(rows) ? rows[0] : null;
    const roleNames = Array.isArray(appRow?.related_roles)
      ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
      : [];
    const existingNames = new Set(roles.map((r) => r.name));
    const missingIamRows = roleNames
      .filter((name) => !existingNames.has(name))
      .map((name, index) => ({
        id: -1 - index,
        name,
        title: null as string | null,
        description: 'iam_apps.related_roles',
      }));

    return {
      app: appName,
      roles: [
        ...roles.map((r) => ({
          id: r.id,
          name: r.name,
          title: r.title,
          description: r.description,
        })),
        ...missingIamRows,
      ],
    };
  }

  if (appName === 'internship') {
    const roles = await Role.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: 'apps.internship%' } },
          { name: { [Op.like]: 'roles.admin%' } },
          { name: { [Op.like]: 'roles.student%' } },
        ],
      },
      order: [['name', 'ASC']],
    });
    const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
      'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
      { replacements: { name: appName }, type: QueryTypes.SELECT },
    );
    const appRow = Array.isArray(rows) ? rows[0] : null;
    const roleNames = Array.isArray(appRow?.related_roles)
      ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
      : [];
    const existingNames = new Set(roles.map((r) => r.name));
    const missingIamRows = roleNames
      .filter((name) => !existingNames.has(name))
      .map((name, index) => ({
        id: -1 - index,
        name,
        title: null as string | null,
        description: 'iam_apps.related_roles',
      }));

    return {
      app: appName,
      roles: [
        ...roles.map((r) => ({
          id: r.id,
          name: r.name,
          title: r.title,
          description: r.description,
        })),
        ...missingIamRows,
      ],
    };
  }

  if (appName === 'improvement') {
    const roles = await Role.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: 'apps.improvement%' } },
          { name: { [Op.like]: 'roles.admin%' } },
          { name: { [Op.like]: 'roles.student%' } },
        ],
      },
      order: [['name', 'ASC']],
    });
    const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
      'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
      { replacements: { name: appName }, type: QueryTypes.SELECT },
    );
    const appRow = Array.isArray(rows) ? rows[0] : null;
    const roleNames = Array.isArray(appRow?.related_roles)
      ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
      : [];
    const improvementCoreRoleNames = [
      'apps.improvement.roles.app-manager',
      'apps.improvement.roles.hq',
      'apps.improvement.roles.graduate',
      'roles.admin',
      'roles.student',
    ];
    const mergedRoleNames = Array.from(new Set([...roleNames, ...improvementCoreRoleNames]));
    const existingNames = new Set(roles.map((r) => r.name));
    const missingIamRows = mergedRoleNames
      .filter((name) => !existingNames.has(name))
      .map((name, index) => ({
        id: -1 - index,
        name,
        title: null as string | null,
        description: 'iam_apps.related_roles',
      }));

    return {
      app: appName,
      roles: [
        ...roles.map((r) => ({
          id: r.id,
          name: r.name,
          title: r.title,
          description: r.description,
        })),
        ...missingIamRows,
      ],
    };
  }

  if (appName === 'myprofile') {
    const roles = await Role.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: 'apps.myprofile%' } },
          { name: { [Op.like]: 'roles.admin%' } },
          { name: { [Op.like]: 'roles.expert%' } },
          { name: { [Op.like]: 'roles.teacher%' } },
        ],
      },
      order: [['name', 'ASC']],
    });
    const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
      'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
      { replacements: { name: appName }, type: QueryTypes.SELECT },
    );
    const appRow = Array.isArray(rows) ? rows[0] : null;
    const roleNames = Array.isArray(appRow?.related_roles)
      ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
      : [];
    const existingNames = new Set(roles.map((r) => r.name));
    const missingIamRows = roleNames
      .filter((name) => !existingNames.has(name))
      .map((name, index) => ({
        id: -1 - index,
        name,
        title: null as string | null,
        description: 'iam_apps.related_roles',
      }));

    return {
      app: appName,
      roles: [
        ...roles.map((r) => ({
          id: r.id,
          name: r.name,
          title: r.title,
          description: r.description,
        })),
        ...missingIamRows,
      ],
    };
  }

  if (appName === 'planning') {
    const roles = await Role.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: 'apps.planning%' } },
          { name: { [Op.like]: 'roles.admin%' } },
        ],
      },
      order: [['name', 'ASC']],
    });
    const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
      'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
      { replacements: { name: appName }, type: QueryTypes.SELECT },
    );
    const appRow = Array.isArray(rows) ? rows[0] : null;
    const roleNames = Array.isArray(appRow?.related_roles)
      ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
      : [];
    const existingNames = new Set(roles.map((r) => r.name));
    const missingIamRows = roleNames
      .filter((name) => !existingNames.has(name))
      .map((name, index) => ({
        id: -1 - index,
        name,
        title: null as string | null,
        description: 'iam_apps.related_roles',
      }));

    return {
      app: appName,
      roles: [
        ...roles.map((r) => ({
          id: r.id,
          name: r.name,
          title: r.title,
          description: r.description,
        })),
        ...missingIamRows,
      ],
    };
  }

  const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
    'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
    { replacements: { name: appName }, type: QueryTypes.SELECT }
  );

  const appRow = Array.isArray(rows) ? rows[0] : null;
  const roleNames = Array.isArray(appRow?.related_roles)
    ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
    : [];

  if (!roleNames.length) {
    return { app: appName, roles: [] };
  }

  const roles = await Role.findAll({
    where: { name: { [Op.in]: roleNames } },
    order: [['name', 'ASC']],
  });
  const existingNames = new Set(roles.map((r) => r.name));
  const missingIamRows = roleNames
    .filter((name) => !existingNames.has(name))
    .map((name, index) => ({
      id: -1 - index,
      name,
      title: null as string | null,
      description: 'iam_apps.related_roles',
    }));

  return {
    app: appName,
    roles: [
      ...roles.map((r) => ({
        id: r.id,
        name: r.name,
        title: r.title,
        description: r.description,
      })),
      ...missingIamRows,
    ],
  };

}

/**
 * GET /api/v1/sso/app-roles/:appName
 * نام اپ را می‌گیرد و لیست نقش‌های مرتبط با آن را برمی‌گرداند.
 * - برای اپ exam-centers: همهٔ نقش‌هایی که نام (نوتیشن) آن‌ها با apps.final یا apps.exam-center شروع شود (از جدول roles).
 * - برای اپ internship و improvement و planning: همهٔ نقش‌های apps.<app>.* از جدول roles (+ merge با related_roles).
 * - برای سایر اپ‌ها: نقش‌های ذکر شده در فیلد related_roles جدول iam_apps.
 * - title از roles.title (فارسی) یا iam_role_names (بر اساس branch نقش) پر می‌شود.
 * خروجی: { app: string, roles: { id, name, title, description }[] }
 */
router.get('/app-roles/:appName', async (req: Request, res: Response) => {
  try {
    const appName = String(req.params.appName ?? '').trim();
    if (!appName) {
      return res.status(400).json({ error: 'Bad Request', message: 'نام اپ الزامی است.' });
    }

    const result = await getAppRoles(appName);
    const roles = await enrichAppRolesWithIamTitles(result.roles ?? []);
    return res.json({ ...result, roles, data: roles });
  } catch (err) {
    console.error('Get app-roles error:', err);
    return res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت نقش‌های مرتبط با اپ.' });
  }
});



/** استعلام سشن و نقش‌ها برای یک اپ خاص — فقط roleهای مرتبط با آن اپ را برمی‌گرداند */
router.get(`/me/:appName`, async (req, res) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }

  const appName = String(req.params.appName ?? '').trim();
  if (!appName) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'نام اپ الزامی است.' });
    return;
  }

  try {
    await expireImpersonationIfNeeded(req);
    await refreshSessionRolesFromUpro(req);

    const personId = String(sessionUser.id ?? '');
    const uproMerged = await loadMergedRolesForPerson(personId).catch(() => [] as string[]);

    const allRolesRaw: string[] = Array.isArray(req.session?.user?.roles) ? req.session!.user!.roles! : [];
    const imp = req.session?.impersonation;
    const allRoles =
      imp?.app === appName && Array.isArray(imp.target?.roles)
        ? [...new Set([...imp.target.roles, ...allRolesRaw])]
        : allRolesRaw;
    const filterContext: {
      personId?: string;
      uproRoles?: string[];
      internshipAccess?: { code?: string; message?: string } | null;
    } = {
      personId,
      uproRoles: uproMerged,
    };
    let filteredRoles = await filterSessionRolesForApp(allRoles, appName, filterContext);

    const activeRoleByApp = getMergedActiveRoleByApp(req.session);
    const explicitReportCardStored =
      appName === 'report-card' ? String(activeRoleByApp[appName] || '').trim() : '';
    if (
      appName === 'report-card' &&
      explicitReportCardStored &&
      isReportCardCandidateStoredRole(explicitReportCardStored) &&
      !filteredRoles.includes(explicitReportCardStored)
    ) {
      filteredRoles = [...filteredRoles, explicitReportCardStored];
    }

    /** جانشینی والد: activeRole قدیمی actor را از سشن حذف کن */
    if (
      isPreRegisterParentImpersonationSession(req.session) &&
      activeRoleByApp[appName] &&
      !filteredRoles.includes(activeRoleByApp[appName]!)
    ) {
      delete activeRoleByApp[appName];
      if (req.session?.activeRoleByApp) {
        delete req.session.activeRoleByApp[appName];
        await saveSessionPromise(req);
      }
    }

    let activeRole =
      activeRoleByApp[appName] && filteredRoles.includes(activeRoleByApp[appName]!)
        ? activeRoleByApp[appName]
        : null;

    /** ورود نمایشی: activeRole تزریق‌شده حتی اگر UPRO خالی باشد */
    if (!activeRole && imp?.app === appName && imp.activeRole) {
      const impRole = String(imp.activeRole).trim();
      if (impRole) {
        activeRole = impRole;
        if (!filteredRoles.includes(impRole)) {
          filteredRoles = [...filteredRoles, impRole];
        }
      }
    }

    /** ورود مستقیم improvement: داوطلب بدون دانش‌آموز UPRO — graduate@IR2O2 و activeRole پیش‌فرض */
    if (!activeRole && appName === 'improvement' && !imp) {
      activeRole = pickImprovementActiveRole(filteredRoles);
    }

    if (appName === 'improvement' && activeRole) {
      await persistImprovementSessionState(req, filteredRoles, activeRole);
    }

    const storedIsInjectedStudent = String(activeRole || '').trim().toLowerCase() === 'roles.student';
    const reportCardUserPickedRole =
      appName === 'report-card' &&
      Boolean(explicitReportCardStored) &&
      explicitReportCardStored.toLowerCase() !== 'roles.student';
    if (
      appName === 'report-card' &&
      !imp &&
      !reportCardUserPickedRole &&
      (!activeRole || storedIsInjectedStudent)
    ) {
      activeRole = pickReportCardActiveRole(filteredRoles) ?? activeRole;
    }
    if (appName === 'report-card' && activeRole) {
      const wouldDowngradeCandidate =
        isReportCardCandidateStoredRole(explicitReportCardStored) &&
        !isReportCardCandidateStoredRole(String(activeRole || ''));
      if (!wouldDowngradeCandidate) {
        await persistReportCardSessionState(req, activeRole);
      }
    }

    const orgPath =
      activeRole && activeRole.includes('@') ? [activeRole.split('@')[1]] : [];

    const u = req.session!.user!;
    const responseBody: Record<string, unknown> = {
      ok: true,
      user: {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        roles: filteredRoles,
        activeRole,
        orgPath,
      },
      impersonation: impersonationStatusForResponse(req.session),
    };
    if (appName === 'internship' && filterContext.internshipAccess) {
      responseBody.internshipAccess = filterContext.internshipAccess;
    }
    res.json(responseBody);
  } catch (err) {
    console.error(`GET /me/${appName} failed:`, err);
    res.status(500).json({
      ok: false,
      error: 'Internal Server Error',
      message: 'خطا در دریافت سشن کاربر برای این اپ.',
    });
  }
});



/** بخش‌های فرانت قابل مشاهده برای کاربر لاگین‌شده بر اساس نقش‌ها و spec ایمپورت‌شده در IAM */
router.get(`/me/:appName/visible-sections`, async (req, res) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.', sections: [] });
    return;
  }

  const appName = String(req.params.appName ?? '').trim();
  if (!appName) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'نام اپ الزامی است.', sections: [] });
    return;
  }

  await expireImpersonationIfNeeded(req);
  await refreshSessionRolesFromUpro(req);

  const personId = String(sessionUser.id ?? '');
  const uproMerged = await loadMergedRolesForPerson(personId).catch(() => [] as string[]);
  const allRoles: string[] = Array.isArray(req.session?.user?.roles) ? req.session!.user!.roles! : [];
  const filteredRoles = await filterSessionRolesForApp(allRoles, appName, {
    personId,
    uproRoles: uproMerged,
  });

  try {
    // const iamUrl = getIamUrl().replace(/\/+$/, '');
    // const sectionsResp = await fetch(
    //   `${iamUrl}/api/v1/iam/frontend-spec/sections?frontend_slug=${encodeURIComponent(appName)}`
    // );
    // if (!sectionsResp.ok) {
    //   res.json({ ok: true, sections: [] });
    //   return;
    // }
    // const sectionsJson = (await sectionsResp.json().catch(() => null)) as {
    //   data?: Array<{ id: number; frontend_slug: string; section_key: string; path_full: string | null; label: string | null; sort_order: number; allowed_roles: string[] }>;
    // } | null;
    const frontendSlug = typeof req.query.frontend_slug === 'string' ? req.query.frontend_slug.trim() : appName;
    const where = frontendSlug ? { frontend_slug: frontendSlug } : {};
    const list = await FrontendAccessSection.findAll({
      where,
      order: [['frontend_slug', 'ASC'], ['sort_order', 'ASC'], ['section_key', 'ASC']],
    });
    const sectionsJson = {
      data: list.map((r) => ({
        id: r.id,
        frontend_slug: r.frontend_slug,
        section_key: r.section_key,
        path_full: r.path_full,
        label: r.label,
        sort_order: r.sort_order,
        allowed_roles: Array.isArray((r as any).allowed_roles) ? (r as any).allowed_roles : [],
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: list.length,
    };
    const allSections = Array.isArray(sectionsJson?.data) ? sectionsJson!.data! : [];

    const activeRoleByApp = getMergedActiveRoleByApp(req.session);
    let activeRoleForFilter =
      activeRoleByApp[appName] && filteredRoles.includes(activeRoleByApp[appName])
        ? activeRoleByApp[appName]
        : null;

    if (!activeRoleForFilter && appName === 'improvement') {
      activeRoleForFilter = pickImprovementActiveRole(filteredRoles);
      if (activeRoleForFilter) {
        await persistImprovementSessionState(req, filteredRoles, activeRoleForFilter);
      }
    }

    /** فقط نقش فعال سوییچر — در غیر این صورت همهٔ نقش‌های اپ (سازگاری قدیمی) */
    const rolesForVisibility =
      activeRoleForFilter ? [activeRoleForFilter] : filteredRoles;

    const visible = allSections.filter((s) => {
      const allowed = Array.isArray(s.allowed_roles) ? s.allowed_roles : [];
      if (allowed.length === 0) return false;
      return userRolesMatchAllowedRoles(rolesForVisibility, allowed);
    }).map((s) => ({
      id: s.id,
      section_key: s.section_key,
      path_full: s.path_full,
      label: s.label,
      allowed_roles: s.allowed_roles
    }));

    let activeRole = activeRoleForFilter;
    const orgPath =
      activeRole && activeRole.includes('@') ? [activeRole.split('@')[1]] : [];

    const user = {
      id: sessionUser.id,
      username: sessionUser.username,
      displayName: sessionUser.displayName,
      roles: filteredRoles,
      activeRole,
      orgPath,
    };
    res.json({ ok: true, sections: visible, user, impersonation: impersonationStatusForResponse(req.session) });
  } catch (err) {
    console.error('Gateway visible-sections IAM fetch error:', err);
    res.json({ ok: true, sections: [] });
  }
});

/**
 * POST /api/v1/sso/active-role
 * تنظیم نقش فعال برای یک اپ (سوییچ نقش). قبل از اعتبارسنجی نقش‌ها از UPRO تازه می‌شوند (همان /me/:app).
 */
router.post('/active-role', async (req: Request, res: Response) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }
  const app = typeof req.body?.app === 'string' ? req.body.app.trim() : '';
  const role = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
  if (!app) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'پارامتر app الزامی است.' });
    return;
  }

  await expireImpersonationIfNeeded(req);
  await refreshSessionRolesFromUpro(req);

  if (!role) {
    if (req.session!.activeRoleByApp) {
      delete req.session!.activeRoleByApp[app];
    }
    try {
      await saveSessionPromise(req);
      res.json({ ok: true, activeRole: null });
    } catch (err) {
      console.error('Session save error (active-role clear):', err);
      res.status(500).json({ ok: false, message: 'خطای ذخیره سشن.' });
    }
    return;
  }

  const allRoles: string[] = Array.isArray(req.session?.user?.roles) ? req.session!.user!.roles! : [];
  const personId = String(sessionUser.id ?? '');
  const uproMerged = await loadMergedRolesForPerson(personId).catch(() => [] as string[]);
  const filteredRoles = await filterSessionRolesForApp(allRoles, app, {
    personId,
    uproRoles: uproMerged,
  });
  if (!filteredRoles.includes(role)) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'نقش انتخاب‌شده معتبر نیست.' });
    return;
  }

  if (!req.session!.activeRoleByApp) req.session!.activeRoleByApp = {};
  req.session!.activeRoleByApp[app] = role;
  /** ورود نمایشی انجمن/کارورزی: Gateway از impersonation.activeRole می‌خواند — با سوییچر همگام شود */
  const impersonation = req.session?.impersonation;
  if (impersonation && impersonation.app === app && filteredRoles.includes(role)) {
    impersonation.activeRole = role;
  }
  if (app === 'improvement') {
    req.session!.user!.roles = mergeImprovementRolesIntoSession(allRoles, filteredRoles);
  }
  try {
    await saveSessionPromise(req);
    res.json({ ok: true, activeRole: role });
  } catch (err) {
    console.error('Session save error (active-role):', err);
    res.status(500).json({ ok: false, message: 'خطای ذخیره سشن.' });
  }
});

/** GET /api/v1/sso/active-role?app=... — خواندن نقش فعال فعلی برای یک اپ */
router.get('/active-role', async (req: Request, res: Response) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  const app = typeof req.query?.app === 'string' ? req.query.app.trim() : '';
  if (!app) {
    res.status(400).json({ ok: false, error: 'Bad Request' });
    return;
  }
  await expireImpersonationIfNeeded(req);
  const activeRoleByApp = getMergedActiveRoleByApp(req.session);
  res.json({ ok: true, activeRole: activeRoleByApp[app] ?? null });
});

export default router;
