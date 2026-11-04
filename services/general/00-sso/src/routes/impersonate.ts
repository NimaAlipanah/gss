/**
 * جانشینی سشن (Session Impersonation) برای تست/پایلوت ستاد.
 *
 * - فقط نقش‌های مجاز ستاد می‌توانند سشن کاربر دیگری را به‌جای خود فعال کنند.
 * - تا وقتی فعال است، session.user به‌جای کاربر اصلی، کاربر هدف را نشان می‌دهد. کاربر اصلی
 *   در session.impersonation.original نگهداری می‌شود و با POST /impersonate/stop بازمی‌گردد.
 * - تمام شروع/خاتمه‌ها در impersonation_log ثبت می‌شود.
 */
import { Router, Request, Response } from 'express';
import { WhereOptions } from 'sequelize';
import bcrypt from 'bcrypt';
import { ImpersonationConfig, ImpersonationLog, Persons, User } from '../models';
import type { UserAttributes } from '../models/User';
import { ensureImprovementGraduateRole, loadAuthoritativeRolesForPerson } from '../lib/personRoles';
import {
  actorMatchesAllowed,
  actorMayImpersonateParentTeacherAssociation,
  isSelfImpersonation,
  isUsableImpersonationNationalId,
  normalizeImpersonationNationalId,
  PTA_IMPERSONATION_APP,
  resolveImpersonationActiveRole,
  rolesForParentTeacherAssociationImpersonation,
  rolesForPreRegisterImpersonation,
  sanitizeImpersonationAllowedActorBranches,
  sessionClaimsForbiddenStaffPrivilege,
} from '../lib/impersonationAccess';

const router = Router();

const DEFAULT_TTL_MINUTES = 30;
const MAX_TTL_MINUTES = 240;

/** کلید پیش‌فرض اپ‌های مجاز برای جانشینی (هم‌راستا با موارد دیگر در کد) */
const SUPPORTED_APPS = new Set([
  'pre-register',
  'internship',
  'improvement',
  'planning',
  'outsourcing',
  PTA_IMPERSONATION_APP,
]);

function normalizeDigits(s: unknown): string {
  return String(s ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\D/g, '');
}

function clientIp(req: Request): string | null {
  const xf = String(req.headers['x-forwarded-for'] ?? '').split(',')[0]?.trim();
  if (xf) return xf;
  return (req.socket && (req.socket as { remoteAddress?: string }).remoteAddress) || null;
}

function userAgent(req: Request): string | null {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' && ua.trim() ? ua.trim() : null;
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

async function loadConfig(): Promise<{
  enabled: boolean;
  ttlMinutes: number;
  allowedActorRoleBranches: string[];
  requiredActorOrgPath: string;
}> {
  const row = await ImpersonationConfig.findByPk(1);
  if (!row) {
    return {
      enabled: false,
      ttlMinutes: DEFAULT_TTL_MINUTES,
      allowedActorRoleBranches: sanitizeImpersonationAllowedActorBranches([
        'apps.pre-register.roles.app-manager',
      ]),
      requiredActorOrgPath: 'IR2O2',
    };
  }
  return {
    enabled: Boolean(row.enabled),
    ttlMinutes: Math.max(1, Math.min(MAX_TTL_MINUTES, Number(row.ttl_minutes) || DEFAULT_TTL_MINUTES)),
    allowedActorRoleBranches: sanitizeImpersonationAllowedActorBranches(
      Array.isArray(row.allowed_actor_role_branches)
        ? row.allowed_actor_role_branches.map((s) => String(s).trim()).filter(Boolean)
        : [],
    ),
    requiredActorOrgPath: String(row.required_actor_org_path ?? 'IR2O2').trim() || 'IR2O2',
  };
}

/** نقش پیش‌فرض داوطلب improvement در ورود نمایشی (بدون UPRO / بدون نقش improvement). */

/** نقش‌های مرتبط با اپِ هدف (برای انتخاب activeRole پیش‌فرض). app-aware برای pre-register و internship. */
function pickDefaultActiveRoleForApp(targetRoles: string[], app: string): string | null {
  if (app === 'internship') {
    const studentRoles = targetRoles.filter(
      (r) => (r.split('@')[0] ?? '').trim() === 'roles.student' && r.includes('@'),
    );
    if (studentRoles.length) {
      return studentRoles.find((r) => r.endsWith('@IR2O2')) ?? studentRoles[0]!;
    }
  }
  const prefix = `apps.${app}.roles.`;
  const appRoles = targetRoles.filter((r) => {
    const branch = r.split('@')[0] ?? '';
    return branch.startsWith(prefix) || branch.startsWith('roles.admin');
  });
  if (appRoles.length === 0) return null;
  if (appRoles.length === 1) return appRoles[0]!;
  // اولویت: استانی > منطقه‌ای > admin > مدیر اپ > hq؛ graduate (داوطلب) آخر — وقتی پرسنل هم دارد، staff تست شود.
  const order = (r: string): number => {
    const b = r.split('@')[0] ?? '';
    if (b.includes('province')) return 0;
    if (b.includes('region') || b.includes('district')) return 1;
    if (b.startsWith('roles.admin')) return 2;
    if (b.includes('app-manager')) return 3;
    if (b.includes('hq')) return 4;
    if (b.includes('graduate')) return 6;
    return 5;
  };
  return [...appRoles].sort((a, b) => order(a) - order(b))[0]!;
}

function rolesForImprovementImpersonation(rawRoles: string[]): string[] {
  const upro = [...new Set(rawRoles.map((r) => String(r || '').trim()).filter(Boolean))];
  return ensureImprovementGraduateRole(upro, { uproRoles: upro });
}

function rolesForInternshipImpersonation(rawRoles: string[]): string[] {
  const roles = [...new Set(rawRoles.map((r) => String(r || '').trim()).filter(Boolean))];
  const hasStudent = roles.some((r) => (r.split('@')[0] ?? '').trim() === 'roles.student');
  if (hasStudent) return roles;
  return [...roles, 'roles.student'];
}

/** خواندن کاربر فعلی نشست (اصلی، نه target). */
function getActorSnapshot(req: Request): {
  row_id: number;
  id: string;
  username: string;
  displayName: string;
  roles: string[];
  activeRoleByApp?: Record<string, string>;
} | null {
  const imp = req.session?.impersonation;
  if (imp?.original) return imp.original;
  const u = req.session?.user;
  if (!u) return null;
  return {
    row_id: u.row_id,
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    roles: Array.isArray(u.roles) ? u.roles : [],
    activeRoleByApp: req.session?.activeRoleByApp ? { ...req.session.activeRoleByApp } : undefined,
  };
}

/**
 * گیت actor: نقش را از UPRO/IAM پایدار می‌خواند — نه از session.user.roles.
 * سشن آلوده (دانش‌آموز + app-manager جعلی) رد می‌شود و نقش سشن به authoritative ترمیم می‌شود.
 */
async function requireActorHq(
  req: Request,
  res: Response,
  opts: { requireEnabled?: boolean } = {},
): Promise<{
  actor: ReturnType<typeof getActorSnapshot>;
  config: Awaited<ReturnType<typeof loadConfig>>;
  /** مدیر سیستم انجمن که در فهرست سراسری بازیگر نیست — فقط اپ انجمن. */
  ptaActorOnly: boolean;
} | null> {
  if (!req.session?.user) {
    res.status(401).json({ ok: false, message: 'سشن یافت نشد. ابتدا وارد شوید.' });
    return null;
  }
  const config = await loadConfig();
  if (opts.requireEnabled !== false && !config.enabled) {
    res.status(403).json({ ok: false, message: 'قابلیت ورود نمایشی برای تست در حال حاضر غیرفعال است.' });
    return null;
  }
  const actor = getActorSnapshot(req);
  if (!actor) {
    res.status(401).json({ ok: false, message: 'سشن معتبر یافت نشد.' });
    return null;
  }

  let authoritativeRoles: string[] = [];
  try {
    authoritativeRoles = await loadAuthoritativeRolesForPerson(actor.id);
  } catch (e) {
    console.error('requireActorHq loadAuthoritativeRolesForPerson failed:', e);
    res.status(503).json({ ok: false, message: 'خطا در خواندن نقش‌های authoritative کاربر.' });
    return null;
  }

  const sessionRoles = Array.isArray(actor.roles) ? actor.roles : [];
  if (
    !req.session.impersonation &&
    sessionClaimsForbiddenStaffPrivilege({
      sessionRoles,
      authoritativeRoles,
      allowedActorBranches: config.allowedActorRoleBranches,
      requiredOrgPath: config.requiredActorOrgPath,
    })
  ) {
    // ترمیم آلودگی سشن: هویت همان شخص می‌ماند، نقش‌ها به UPRO برمی‌گردد
    try {
      if (req.session.user) {
        req.session.user.roles = authoritativeRoles.length ? authoritativeRoles : ['roles.student'];
        await saveSession(req);
      }
    } catch (healErr) {
      console.error('requireActorHq session heal failed:', healErr);
    }
  }

  const check = actorMatchesAllowed(
    authoritativeRoles,
    config.allowedActorRoleBranches,
    config.requiredActorOrgPath,
  );
  const ptaActor = actorMayImpersonateParentTeacherAssociation(
    authoritativeRoles,
    config.requiredActorOrgPath,
  );
  if (!check.ok && !ptaActor) {
    res.status(403).json({
      ok: false,
      message:
        'برای استفاده از ورود نمایشی، باید نقش مجاز ستاد در UPRO/IAM پایدار شما ثبت شده باشد (نه فقط در سشن).',
    });
    return null;
  }

  return {
    actor: {
      ...actor,
      roles: authoritativeRoles,
    },
    config,
    ptaActorOnly: ptaActor && !check.ok,
  };
}

function ttlMinutesFromBody(input: unknown, configTtl: number): number {
  const n = Number(input);
  if (!Number.isFinite(n) || n <= 0) return configTtl;
  return Math.max(1, Math.min(MAX_TTL_MINUTES, Math.floor(n)));
}

function personDisplayName(person: { fname?: string | null; lname?: string | null; rand_id: string }): string {
  return [person.fname, person.lname].filter(Boolean).join(' ').trim() || person.rand_id;
}

async function ensureActiveSsoUserForPerson(person: {
  rand_id: string;
  fname?: string | null;
  lname?: string | null;
}): Promise<User> {
  const displayName = personDisplayName(person);
  const existing = await User.findOne({
    where: { persons_ucid: person.rand_id } as WhereOptions<UserAttributes>,
  });
  if (existing) {
    const updates: Partial<UserAttributes> = {};
    if (existing.status !== 1) updates.status = 1;
    if (!String(existing.display_name ?? '').trim() && displayName) {
      updates.display_name = displayName;
    }
    if (Object.keys(updates).length > 0) {
      await existing.update(updates);
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(
    `impersonation-bootstrap:${person.rand_id}:${Date.now()}:${Math.random()}`,
    10,
  );
  return User.create({
    status: 1,
    persons_ucid: person.rand_id,
    password_hash: passwordHash,
    display_name: displayName,
  });
}

// -------- routes --------

/** GET /api/v1/sso/impersonate/config — خواندن وضعیت فعال‌سازی (همه کاربران سشن‌دار) */
router.get('/config', async (req, res) => {
  if (!req.session?.user) {
    res.status(401).json({ ok: false, message: 'سشن یافت نشد.' });
    return;
  }
  const c = await loadConfig();
  res.json({ ok: true, data: c });
});

/** PUT /api/v1/sso/impersonate/config — تغییر تنظیمات (فقط HQ) */
router.put('/config', async (req, res) => {
  const guard = await requireActorHq(req, res, { requireEnabled: false }).catch((e) => {
    console.error('impersonate/config guard error:', e);
    return null;
  });
  if (!guard) return;

  const enabled = req.body && typeof req.body.enabled === 'boolean' ? req.body.enabled : undefined;
  const ttlRaw = req.body?.ttlMinutes;
  const branchesRaw = req.body?.allowedActorRoleBranches;
  const orgPathRaw = req.body?.requiredActorOrgPath;

  const ttl = ttlRaw == null ? undefined : ttlMinutesFromBody(ttlRaw, guard.config.ttlMinutes);
  const branches = Array.isArray(branchesRaw)
    ? sanitizeImpersonationAllowedActorBranches(branchesRaw.map((s) => String(s ?? '').trim()).filter(Boolean))
    : undefined;
  const orgPath = typeof orgPathRaw === 'string' && orgPathRaw.trim() ? orgPathRaw.trim() : undefined;

  const updates: Partial<{
    enabled: boolean;
    ttl_minutes: number;
    allowed_actor_role_branches: string[];
    required_actor_org_path: string;
  }> = {};
  if (enabled !== undefined) updates.enabled = enabled;
  if (ttl !== undefined) updates.ttl_minutes = ttl;
  if (branches !== undefined && branches.length > 0) updates.allowed_actor_role_branches = branches;
  if (orgPath !== undefined) updates.required_actor_org_path = orgPath;

  const row = await ImpersonationConfig.findByPk(1);
  if (row) {
    await row.update({ ...updates, updated_at: new Date(), updated_by_user_id: guard.actor!.row_id });
  } else {
    await ImpersonationConfig.create({
      id: 1,
      enabled: updates.enabled ?? false,
      ttl_minutes: updates.ttl_minutes ?? DEFAULT_TTL_MINUTES,
      allowed_actor_role_branches: updates.allowed_actor_role_branches ?? [
        'apps.pre-register.roles.app-manager',
      ],
      required_actor_org_path: updates.required_actor_org_path ?? 'IR2O2',
      updated_at: new Date(),
      updated_by_user_id: guard.actor!.row_id,
    });
  }

  const data = await loadConfig();
  res.json({ ok: true, data });
});

/** POST /api/v1/sso/impersonate/resolve — جستجوی کد ملی هدف (فقط HQ) */
router.post('/resolve', async (req, res) => {
  const guard = await requireActorHq(req, res).catch((e) => {
    console.error('impersonate/resolve guard error:', e);
    return null;
  });
  if (!guard) return;

  const natcode = normalizeImpersonationNationalId(normalizeDigits(req.body?.nationalId));
  if (!isUsableImpersonationNationalId(natcode)) {
    res.status(400).json({ ok: false, message: 'شناسه باید ۸ تا ۱۲ رقم معتبر باشد.' });
    return;
  }

  const person = await Persons.findOne({ where: { natcode } });
  if (!person) {
    res.status(404).json({
      ok: false,
      code: 'PERSON_NOT_FOUND',
      message:
        'این کاربر در سامانه اشخاص (SSO) یافت نشد. برای اتباع، شناسه باید دقیقاً همان مقدار ثبت‌شده در persons.natcode باشد؛ در صورت نیاز یک‌بار از my.medu.ir وارد شوید.',
    });
    return;
  }

  if (isSelfImpersonation(guard.actor!.id, person.rand_id)) {
    res.status(400).json({
      ok: false,
      code: 'SELF_IMPERSONATION',
      message: 'ورود نمایشی روی حساب خودتان مجاز نیست.',
    });
    return;
  }

  let ssoUser: User;
  try {
    ssoUser = await ensureActiveSsoUserForPerson(person);
  } catch (e) {
    console.error('impersonate/resolve ensure sso user failed:', e);
    res.status(500).json({ ok: false, message: 'خطا در ایجاد/فعال‌سازی کاربر SSO برای این شخص.' });
    return;
  }

  const roles = await loadAuthoritativeRolesForPerson(person.rand_id);

  const displayName =
    [person.fname, person.lname].filter(Boolean).join(' ').trim() ||
    (ssoUser.display_name ?? '') ||
    person.rand_id;

  res.json({
    ok: true,
    data: {
      person: {
        randId: person.rand_id,
        natcode: person.natcode,
        firstName: person.fname,
        lastName: person.lname,
        displayName,
      },
      ssoUser: ssoUser
        ? {
            id: ssoUser.id,
            username: ssoUser.persons_ucid,
            displayName: ssoUser.display_name,
          }
        : null,
      roles,
      hasSsoUser: true,
      canImpersonate: true,
    },
  });
});

/** POST /api/v1/sso/impersonate/start — سوئیچ سشن به کاربر هدف */
router.post('/start', async (req, res) => {
  const guard = await requireActorHq(req, res).catch((e) => {
    console.error('impersonate/start guard error:', e);
    return null;
  });
  if (!guard) return;

  if (req.session?.impersonation) {
    res.status(409).json({
      ok: false,
      message: 'هم‌اکنون در حال تست به‌جای کاربر دیگری هستید. ابتدا از حالت تست خارج شوید.',
    });
    return;
  }

  const app = typeof req.body?.app === 'string' ? req.body.app.trim() : 'pre-register';
  if (!SUPPORTED_APPS.has(app)) {
    res.status(400).json({ ok: false, message: 'اپ پشتیبانی‌نشده برای ورود نمایشی.' });
    return;
  }
  if (guard.ptaActorOnly && app !== PTA_IMPERSONATION_APP) {
    res.status(403).json({
      ok: false,
      message: 'با نقش مدیر سیستم انجمن فقط ورود نمایشی همین سامانه مجاز است.',
    });
    return;
  }

  const natcode = normalizeImpersonationNationalId(normalizeDigits(req.body?.nationalId));
  if (!isUsableImpersonationNationalId(natcode)) {
    res.status(400).json({ ok: false, message: 'شناسه باید ۸ تا ۱۲ رقم معتبر باشد.' });
    return;
  }

  const targetPersonId =
    typeof req.body?.targetPersonId === 'string' ? req.body.targetPersonId.trim() : '';
  const person = targetPersonId
    ? await Persons.findOne({ where: { rand_id: targetPersonId } })
    : await Persons.findOne({ where: { natcode } });
  const personNat = person
    ? normalizeImpersonationNationalId(normalizeDigits(person.natcode))
    : '';
  if (!person || (targetPersonId && personNat !== natcode)) {
    res.status(404).json({
      ok: false,
      code: 'PERSON_NOT_FOUND',
      message:
        'این کاربر در سامانه اشخاص (SSO) یافت نشد. برای اتباع، شناسه باید دقیقاً همان مقدار ثبت‌شده در persons.natcode باشد؛ در صورت نیاز یک‌بار از my.medu.ir وارد شوید.',
    });
    return;
  }

  if (isSelfImpersonation(guard.actor!.id, person.rand_id)) {
    res.status(400).json({
      ok: false,
      code: 'SELF_IMPERSONATION',
      message: 'ورود نمایشی روی حساب خودتان مجاز نیست.',
    });
    return;
  }

  let ssoUser: User;
  try {
    ssoUser = await ensureActiveSsoUserForPerson(person);
  } catch (e) {
    console.error('impersonate/start ensure sso user failed:', e);
    res.status(500).json({ ok: false, message: 'خطا در ایجاد/فعال‌سازی کاربر SSO برای این شخص.' });
    return;
  }

  const parentMode =
    req.body?.parentMode === true ||
    req.body?.parentMode === 'true' ||
    req.body?.parent_mode === true ||
    req.body?.parent_mode === 'true';

  /** فقط نقش‌های پایدار هدف — هرگز نقش کاتالوگ IAM که در UPRO نیست تزریق نشود */
  const mergedRoles = await loadAuthoritativeRolesForPerson(person.rand_id);
  const requestedActiveRole = typeof req.body?.activeRole === 'string' ? req.body.activeRole.trim() : '';
  let targetRoles: string[];
  let activeRole: string | null;
  if (app === PTA_IMPERSONATION_APP) {
    const schoolOrgPath =
      typeof req.body?.schoolOrgPath === 'string'
        ? req.body.schoolOrgPath
        : typeof req.body?.school_org_path === 'string'
          ? req.body.school_org_path
          : '';
    const built = rolesForParentTeacherAssociationImpersonation(mergedRoles, {
      schoolOrgPath,
      requestedActiveRole,
    });
    if (built.error) {
      res.status(400).json({ ok: false, message: built.error });
      return;
    }
    targetRoles = built.roles;
    activeRole = built.activeRole;
  } else {
    targetRoles =
      app === 'pre-register'
        ? rolesForPreRegisterImpersonation(mergedRoles, parentMode)
        : app === 'improvement'
          ? rolesForImprovementImpersonation(mergedRoles)
          : app === 'internship'
            ? rolesForInternshipImpersonation(mergedRoles)
            : [...new Set(mergedRoles.map((r) => String(r || '').trim()).filter(Boolean))];
    activeRole = resolveImpersonationActiveRole({
      parentMode,
      requestedActiveRole,
      targetRoles,
      pickDefault: (roles) => pickDefaultActiveRoleForApp(roles, app),
    });
  }

  const ttlMinutes = ttlMinutesFromBody(req.body?.ttlMinutes, guard.config.ttlMinutes);
  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + ttlMinutes * 60 * 1000);

  const actor = guard.actor!;
  const targetDisplayName =
    [person.fname, person.lname].filter(Boolean).join(' ').trim() ||
    ssoUser.display_name ||
    ssoUser.persons_ucid;

  let logRow;
  try {
    logRow = await ImpersonationLog.create({
      actor_user_id: actor.row_id || null,
      actor_persons_ucid: actor.id,
      actor_username: actor.username,
      actor_display_name: actor.displayName,
      actor_roles: actor.roles,
      target_user_id: ssoUser.id || null,
      target_persons_ucid: person.rand_id,
      target_natcode: person.natcode,
      target_username: ssoUser.persons_ucid,
      target_display_name: targetDisplayName,
      target_roles: targetRoles,
      app,
      active_role: activeRole,
      reason:
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim()
          : parentMode
            ? 'HQ_PARENT_IMPERSONATION'
            : 'HQ_PILOT_TEST',
      ttl_minutes: ttlMinutes,
      started_at: startedAt,
      expires_at: expiresAt,
      ip_address: clientIp(req),
      user_agent: userAgent(req),
    });
  } catch (e) {
    console.error('impersonation_log insert failed:', e);
    res.status(500).json({ ok: false, message: 'خطا در ثبت لاگ ممیزی.' });
    return;
  }

  // ذخیرهٔ سشن اصلی و سوئیچ به هدف
  req.session.impersonation = {
    original: {
      row_id: actor.row_id,
      id: actor.id,
      username: actor.username,
      displayName: actor.displayName,
      roles: actor.roles,
      activeRoleByApp: actor.activeRoleByApp ? { ...actor.activeRoleByApp } : undefined,
    },
    target: {
      row_id: ssoUser.id || null,
      id: person.rand_id,
      username: ssoUser.persons_ucid,
      displayName: targetDisplayName,
      natcode: person.natcode,
      roles: targetRoles,
    },
    app,
    activeRole: activeRole ?? null,
    startedAt: startedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    ttlMinutes,
    reason: logRow.reason,
    logId: logRow.id,
  };

  // session.user باید به هدف سوئیچ شود تا /me و gateway همه‌جا target را برگردانند
  req.session.user = {
    row_id: ssoUser.id,
    id: person.rand_id,
    contact: {},
    username: ssoUser.persons_ucid,
    displayName: targetDisplayName,
    roles: targetRoles,
  };

  // activeRoleByApp را برای اپ مربوطه به نقش پیش‌فرض هدف ست کن (اگر داشت)
  const newActiveMap: Record<string, string> = {};
  if (activeRole) newActiveMap[app] = activeRole;
  req.session.activeRoleByApp = newActiveMap;

  try {
    await saveSession(req);
  } catch (e) {
    console.error('session save (impersonate/start) failed:', e);
    res.status(500).json({ ok: false, message: 'خطا در ذخیرهٔ سشن.' });
    return;
  }

  res.json({
    ok: true,
    data: {
      target: req.session.impersonation.target,
      original: { id: actor.id, displayName: actor.displayName },
      app,
      activeRole,
      startedAt: req.session.impersonation.startedAt,
      expiresAt: req.session.impersonation.expiresAt,
      ttlMinutes,
      logId: logRow.id,
    },
  });
});

/** POST /api/v1/sso/impersonate/stop — بازگرداندن سشن اصلی */
router.post('/stop', async (req, res) => {
  if (!req.session?.user) {
    res.status(401).json({ ok: false, message: 'سشن یافت نشد.' });
    return;
  }
  const imp = req.session.impersonation;
  if (!imp) {
    res.json({ ok: true, data: { active: false, restored: false } });
    return;
  }

  // ثبت پایان در لاگ
  try {
    const row = await ImpersonationLog.findByPk(imp.logId);
    if (row && !row.ended_at) {
      await row.update({
        ended_at: new Date(),
        end_reason: typeof req.body?.reason === 'string' && req.body.reason.trim() ? req.body.reason.trim() : 'manual_stop',
      });
    }
  } catch (e) {
    console.error('impersonation_log update (stop) failed:', e);
  }

  // بازگرداندن session.user و activeRoleByApp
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

  try {
    await saveSession(req);
  } catch (e) {
    console.error('session save (impersonate/stop) failed:', e);
    res.status(500).json({ ok: false, message: 'خطا در ذخیرهٔ سشن.' });
    return;
  }

  res.json({
    ok: true,
    data: {
      active: false,
      restored: true,
      original: { id: imp.original.id, displayName: imp.original.displayName },
    },
  });
});

/** GET /api/v1/sso/impersonate/status — وضعیت فعلی */
router.get('/status', (req, res) => {
  if (!req.session?.user) {
    res.status(401).json({ ok: false, message: 'سشن یافت نشد.' });
    return;
  }
  const imp = req.session.impersonation;
  if (!imp) {
    res.json({ ok: true, data: { active: false } });
    return;
  }
  res.json({
    ok: true,
    data: {
      active: true,
      app: imp.app,
      activeRole: imp.activeRole,
      startedAt: imp.startedAt,
      expiresAt: imp.expiresAt,
      ttlMinutes: imp.ttlMinutes,
      target: imp.target,
      original: { id: imp.original.id, displayName: imp.original.displayName },
      logId: imp.logId,
    },
  });
});

const IMPERSONATION_END_REASON_ADMIN_CLOSED = 'admin_closed';

/** POST /api/v1/sso/impersonate/log/:logId/close — بستن رکورد «در جریان» توسط ادمین ستاد */
router.post('/log/:logId/close', async (req, res) => {
  const guard = await requireActorHq(req, res, { requireEnabled: false }).catch((e) => {
    console.error('impersonate/log/close guard error:', e);
    return null;
  });
  if (!guard) return;

  const logId = parseInt(String(req.params.logId ?? ''), 10);
  if (!Number.isFinite(logId) || logId <= 0) {
    res.status(400).json({ ok: false, message: 'شناسهٔ لاگ نامعتبر است.' });
    return;
  }

  try {
    const row = await ImpersonationLog.findByPk(logId);
    if (!row) {
      res.status(404).json({ ok: false, message: 'رکورد ممیزی یافت نشد.' });
      return;
    }
    if (guard.ptaActorOnly && row.app !== PTA_IMPERSONATION_APP) {
      res.status(403).json({ ok: false, message: 'بستن لاگ ورود نمایشی سامانه‌های دیگر مجاز نیست.' });
      return;
    }
    if (row.ended_at) {
      res.status(409).json({
        ok: false,
        code: 'ALREADY_CLOSED',
        message: 'این ورود نمایشی قبلاً بسته شده است.',
      });
      return;
    }

    const endedAt = new Date();
    await row.update({
      ended_at: endedAt,
      end_reason: IMPERSONATION_END_REASON_ADMIN_CLOSED,
    });

    let sessionStopped = false;
    const imp = req.session?.impersonation;
    if (imp && imp.logId === logId) {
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
      await saveSession(req);
      sessionStopped = true;
    }

    res.json({
      ok: true,
      data: {
        logId,
        endedAt: endedAt.toISOString(),
        endReason: IMPERSONATION_END_REASON_ADMIN_CLOSED,
        sessionStopped,
      },
    });
  } catch (e) {
    console.error('impersonate/log/close failed:', e);
    res.status(500).json({ ok: false, message: 'خطا در بستن رکورد ممیزی.' });
  }
});

/** GET /api/v1/sso/impersonate/log — تاریخچهٔ ممیزی (فقط HQ) */
router.get('/log', async (req, res) => {
  const guard = await requireActorHq(req, res, { requireEnabled: false }).catch((e) => {
    console.error('impersonate/log guard error:', e);
    return null;
  });
  if (!guard) return;

  const limit = Math.max(1, Math.min(200, parseInt(String(req.query.limit ?? '50'), 10) || 50));
  const offset = Math.max(0, parseInt(String(req.query.offset ?? '0'), 10) || 0);
  const requestedApp = typeof req.query.app === 'string' ? req.query.app.trim() : '';
  const appFilter = guard.ptaActorOnly ? PTA_IMPERSONATION_APP : requestedApp;
  const where: WhereOptions = appFilter && SUPPORTED_APPS.has(appFilter) ? { app: appFilter } : {};
  const rows = await ImpersonationLog.findAll({
    where,
    order: [['started_at', 'DESC'], ['id', 'DESC']],
    limit,
    offset,
  });
  res.json({
    ok: true,
    data: rows.map((r) => ({
      id: r.id,
      app: r.app,
      reason: r.reason,
      actor: {
        userId: r.actor_user_id,
        personsUcid: r.actor_persons_ucid,
        username: r.actor_username,
        displayName: r.actor_display_name,
        roles: r.actor_roles,
      },
      target: {
        userId: r.target_user_id,
        personsUcid: r.target_persons_ucid,
        natcode: r.target_natcode,
        username: r.target_username,
        displayName: r.target_display_name,
        roles: r.target_roles,
      },
      activeRole: r.active_role,
      ttlMinutes: r.ttl_minutes,
      startedAt: r.started_at,
      expiresAt: r.expires_at,
      endedAt: r.ended_at,
      endReason: r.end_reason,
      ipAddress: r.ip_address,
    })),
  });
});

export default router;
