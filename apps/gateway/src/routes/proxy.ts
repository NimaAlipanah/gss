import { createProxyMiddleware } from 'http-proxy-middleware';
import type { RequestHandler } from 'express';
import type { ClientRequest } from 'http';
import { getTargetForPath, getApiPrefix } from '../config/services';
import {
  ensureParentGatewayRoles,
  isPreRegisterParentImpersonationSession,
  isStaffPreRegRoleNotation,
  resolveActiveRoleByApp,
  ROLES_STUDENT,
} from '../lib/parentPreRegGatewayRoles';
import { resolveImprovementGatewayRoles } from '../lib/improvementGatewayRoles';
import { resolveInternshipGatewayRoles } from '../lib/internshipGatewayRoles';
import {
  isInjectedParentStudentRole,
  isReportCardServicePath,
  resolveReportCardGatewayRoles,
  storedActiveRoleForApp,
} from '../lib/reportCardGatewayRoles';
import {
  isTarazServicePath,
  resolveTarazGatewayRoles,
} from '../lib/tarazGatewayRoles';
import { isPtaImpersonationSession, resolvePtaGatewayRoles } from '../lib/ptaGatewayRoles';

const WORKSPACE_ID_HEADER = 'x-workspace-id';

function pathIsFlowRuntime(pathStr: string): boolean {
  return pathStr.includes('/flow-runtime');
}

/** همان ورک‌اسپیس انتخاب‌شده در Workflow Studio باید به این سرویس‌ها برسد تا بک‌اند بتواند به flow-runtime همان را بفرستد. */
function pathUsesSessionFlowWorkspace(pathStr: string): boolean {
  return (
    pathIsFlowRuntime(pathStr) ||
    pathStr.includes('/student-pre-registration') ||
    pathStr.includes('/exam-centers') ||
    pathStr.includes('/myprofile')
  );
}

/** اپ از مسیر API — myprofile قبل از internship تا /myprofile/admin/apps/internship اشتباه نشود */
function resolveAppFromApiPath(pathStr: string): string | null {
  if (pathStr.includes('/myprofile')) return 'myprofile';
  if (pathStr.includes('/exam-centers')) return 'exam-centers';
  if (pathStr.includes('/internship')) return 'internship';
  if (pathStr.includes('/improvement')) return 'improvement';
  if (pathStr.includes('/planning')) return 'planning';
  if (pathStr.includes('/taraz')) return 'taraz';
  if (pathStr.includes('/parent-teacher-association')) return 'parent-teacher-association';
  if (pathStr.includes('/my-profile') || pathStr.includes('/report-card')) return 'report-card';
  if (pathStr.includes('/workflow')) return 'workflow';
  if (pathStr.includes('/student-pre-registration') || pathStr.includes('/base-entity')) {
    return 'pre-register';
  }
  return null;
}

function resolveAppFromReferer(referer: string): string | null {
  if (referer.includes('/myprofile')) return 'myprofile';
  if (referer.includes('/exam-centers')) return 'exam-centers';
  if (referer.includes('/internship')) return 'internship';
  if (referer.includes('/improvement')) return 'improvement';
  if (referer.includes('/planning')) return 'planning';
  if (referer.includes('/taraz')) return 'taraz';
  if (referer.includes('/parent-teacher-association')) return 'parent-teacher-association';
  if (referer.includes('/my-profile') || referer.includes('/report-card')) return 'report-card';
  if (referer.includes('/workflow')) return 'workflow';
  if (referer.includes('/student-pre-registration')) return 'pre-register';
  return null;
}

function getIncomingWorkspaceId(req: import('express').Request): string | undefined {
  const raw = req.headers[WORKSPACE_ID_HEADER];
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (typeof s !== 'string') return undefined;
  const t = s.trim();
  return t.length > 0 ? t : undefined;
}

/** نقش‌های سطح منطقه/استان — هماهنگ با exam-centers middleware. */
const REGION_ROLE_SPECS = [
  'sanjesh-expert', 'it-expert', 'protection-expert', 'asset-expert',
  'performance-evaluation-expert', 'head-region',
];

function inferLevelFromRoles(roles: string[]): 'school' | 'district' | 'province' | 'hq' {
  const lower = roles.map((r) => String(r).toLowerCase());
  if (lower.some((r) => r.includes('hq') || r === '0' || r.includes('app-manager') || r.includes('workflow-admin') || r === 'admin')) return 'hq';
  if (lower.some((r) => r.includes('(3)') || r.includes('province') || r === '1')) return 'province';
  if (lower.some((r) => r.includes('(4)') || r.includes('district') || r === '2' || r.includes('head-region'))) return 'district';
  if (lower.some((r) => REGION_ROLE_SPECS.some((spec) => r.includes(spec)) && r.includes('@'))) {
    if (lower.some((r) => r.includes('(3)'))) return 'province';
    return 'district';
  }
  return 'school';
}

function orgPathFromRole(roleNotation: string): string[] | undefined {
  const part = roleNotation.split('@')[1]?.trim();
  return part ? [part] : undefined;
}

/**
 * پروکسی /api/v1/* به سرویس مربوطه. در صورت وجود req.user، هدرهای X-User-Id و X-User-Roles به درخواست پشت‌سر اضافه می‌شوند.
 * همچنین X-Username از سشن SSO (همان شناسهٔ رشته‌ای در جداول دسترسی مثل idp_specs) تا سرویس‌ها عدد userId را به‌اشتباه username نگیرند.
 * برای درخواست‌های exam-centers، X-User-Payload (level و orgPath) هم ارسال می‌شود تا سرویس نقش منطقه/استان را درست تشخیص دهد.
 */
const apiPrefix = getApiPrefix();

export const apiProxy: RequestHandler = createProxyMiddleware({
  changeOrigin: true,
  xfwd: true,
  pathRewrite: (path) => {
    // مسیر دریافتی ممکن است بدون /api/v1 باشد (مثلاً /idp-portal/...)؛ در هر صورت خروجی باید /api/v1/...
    const p = path.startsWith(apiPrefix) ? path : apiPrefix + (path.startsWith('/') ? path : '/' + path);
    return p;
  },
  router: (req) => {
    const path = (req.url || req.path || '').split('?')[0];
    const target = getTargetForPath(path);
    return target;
  },
  on: {
    proxyReq(proxyReq: ClientRequest, req: import('express').Request) {
      const incomingHost = req.headers.host;
      if (incomingHost && !proxyReq.getHeader('X-Forwarded-Host')) {
        proxyReq.setHeader('X-Forwarded-Host', String(incomingHost));
      }
      /** Partner Bearer (و سایر Authorization) باید دست‌نخورده به سرویس مقصد برسد */
      const authorization = req.headers.authorization;
      if (authorization && !proxyReq.getHeader('Authorization')) {
        proxyReq.setHeader('Authorization', authorization);
      }
      const user = (req as import('express').Request & { user?: { userId: number; roles: string[] } }).user;
      if (user) {
        const sessionUser = req.session?.user;
        const loginUsername =
          sessionUser && typeof sessionUser.username === 'string' ? sessionUser.username.trim().toLowerCase() : '';
        if (loginUsername) {
          proxyReq.setHeader('X-Username', loginUsername);
        }
        const referer = (req.headers.referer || req.headers.Referer || '') as string;
        const session = (req as import('express').Request & {
          session?: {
            activeRoleByApp?: Record<string, string>;
            user?: {
              id?: string | number;
              roles?: string[];
              shadow?: { activeRoleByApp?: Record<string, string> };
            };
            impersonation?: {
              app?: string;
              activeRole?: string | null;
              target?: { roles?: string[]; natcode?: string; displayName?: string };
              original?: { id?: string | number; username?: string; roles?: string[] };
              reason?: string;
              expiresAt?: string;
            };
          };
        }).session;
        const effectiveRoles = ensureParentGatewayRoles(user.roles, session);
        let rolesToSend = effectiveRoles.join(',');
        let proxyUserId = user.userId;
        /**
         * نقش فعال هر اپ را از سشن بفرست (مثل exam-centers).
         * در جانشینی «والد» activeRole خالی است — هرگز به یک نقش پرسنلی تنگ نکنید.
         */
        const pathStr = String(
          (req as import('express').Request).originalUrl || req.url || req.path || '',
        ).split('?')[0];
        const appFromPath = resolveAppFromApiPath(pathStr);
        const appFromReferer = resolveAppFromReferer(referer);
        const app = appFromPath ?? appFromReferer;
        const parentImpersonation = isPreRegisterParentImpersonationSession(session);
        /** APIهای پنل ادمین myprofile — همهٔ نقش‌های اپ برای تشخیص app-manager؛ نقش فعال جدا */
        const myprofileAdminApi = pathStr.includes('/myprofile/admin');
        const activeForApp = resolveActiveRoleByApp(session, app, effectiveRoles);
        const staffActiveForApp =
          activeForApp && isStaffPreRegRoleNotation(activeForApp) ? activeForApp : undefined;
        const reportCardApi = app === 'report-card' || isReportCardServicePath(pathStr);
        const tarazApi = app === 'taraz' || isTarazServicePath(pathStr);

        if (app === 'improvement') {
          const improvement = resolveImprovementGatewayRoles(effectiveRoles, activeForApp);
          if (improvement.activeRole) {
            proxyReq.setHeader('X-Active-Role', improvement.activeRole);
            rolesToSend = improvement.activeRole;
          } else if (improvement.roles.length) {
            rolesToSend = improvement.roles.join(',');
          }
        } else if (reportCardApi) {
          const stored = storedActiveRoleForApp(session, 'report-card') ?? activeForApp;
          const reportCard = resolveReportCardGatewayRoles(effectiveRoles, stored);
          const picked = reportCard.activeRole;
          if (picked) {
            proxyReq.setHeader('X-Active-Role', picked);
            rolesToSend = picked;
          } else if (reportCard.roles.length) {
            rolesToSend = reportCard.roles.join(',');
          }
          const cookie = req.headers.cookie;
          if (typeof cookie === 'string' && cookie && !proxyReq.getHeader('Cookie')) {
            proxyReq.setHeader('Cookie', cookie);
          }
        } else if (app === 'internship') {
          const internship = resolveInternshipGatewayRoles(effectiveRoles, activeForApp, session);
          if (internship.activeRole) {
            proxyReq.setHeader('X-Active-Role', internship.activeRole);
            rolesToSend = internship.activeRole;
          } else if (internship.roles.length) {
            rolesToSend = internship.roles.join(',');
          }
        } else if (tarazApi) {
          const stored = storedActiveRoleForApp(session, 'taraz') ?? activeForApp;
          const taraz = resolveTarazGatewayRoles(effectiveRoles, stored ?? null, session);
          if (taraz.activeRole) {
            proxyReq.setHeader('X-Active-Role', taraz.activeRole);
            rolesToSend = taraz.activeRole;
          } else if (taraz.roles.length) {
            rolesToSend = taraz.roles.join(',');
          }
        } else if (isPtaImpersonationSession(session)) {
          const ptaStored =
            resolveActiveRoleByApp(session, 'parent-teacher-association', effectiveRoles) ??
            activeForApp;
          const pta = resolvePtaGatewayRoles(user.roles, ptaStored, session);
          if (pta.activeRole) {
            proxyReq.setHeader('X-Active-Role', pta.activeRole);
          }
          rolesToSend = pta.roles.length ? pta.roles.join(',') : pta.activeRole ?? rolesToSend;
        } else if (!parentImpersonation && activeForApp) {
          proxyReq.setHeader('X-Active-Role', activeForApp);
          if (myprofileAdminApi && app === 'myprofile') {
            rolesToSend = effectiveRoles.join(',');
          } else if (isInjectedParentStudentRole(activeForApp)) {
            rolesToSend = effectiveRoles.join(',');
          } else {
            rolesToSend = activeForApp;
          }
        } else if (parentImpersonation) {
          if (staffActiveForApp) {
            proxyReq.setHeader('X-Active-Role', staffActiveForApp);
            rolesToSend = staffActiveForApp;
          } else {
            proxyReq.setHeader('X-Active-Role', ROLES_STUDENT);
          }
        }
        proxyReq.setHeader('X-User-Id', String(proxyUserId));
        proxyReq.setHeader('X-User-Roles', rolesToSend);

        /**
         * در حالت جانشینی سشن، session.user همان کاربر هدف است (پس X-User-Id/X-User-Roles
         * به‌درستی هدف را به سرویس‌ها معرفی می‌کند). برای ممیزی، هدرهای کاربر اصلی را هم اضافه می‌کنیم
         * تا سرویس‌ها بدانند درخواست از حالت تست/پایلوت آمده است.
         */
        const impersonation = session?.impersonation;
        if (impersonation?.original) {
          if (impersonation.original.id != null) {
            proxyReq.setHeader('X-Impersonated-By', String(impersonation.original.id));
          }
          if (impersonation.original.username) {
            proxyReq.setHeader('X-Impersonated-By-Username', String(impersonation.original.username));
          }
          if (impersonation.reason) {
            proxyReq.setHeader('X-Impersonation-Reason', String(impersonation.reason));
          }
          if (impersonation.expiresAt) {
            proxyReq.setHeader('X-Impersonation-Expires-At', String(impersonation.expiresAt));
          }
          if (impersonation.target?.natcode) {
            proxyReq.setHeader('X-Impersonation-Target-Natcode', String(impersonation.target.natcode));
          }
          if (impersonation.target?.displayName) {
            proxyReq.setHeader(
              'X-Impersonation-Target-Display-Name',
              encodeURIComponent(String(impersonation.target.displayName)),
            );
          }
        }

        if (pathStr.includes('exam-centers')) {
          const roleList = rolesToSend.split(',').map((r) => r.trim()).filter(Boolean);
          const level = inferLevelFromRoles(roleList);
          const orgPath = roleList[0] ? orgPathFromRole(roleList[0]) : undefined;
          const payload = JSON.stringify({ role: { level, orgPath } });
          proxyReq.setHeader('X-User-Payload', encodeURIComponent(payload));
        }
      }

      /** flow-runtime، پیش‌ثبت‌نام و مراکز آزمون: اگر هدر نبود، از سشن استودیو (بک‌اند همان را به flow-runtime پاس می‌دهد). */
      const fullPath = ((req as import('express').Request).originalUrl || req.url || '').split('?')[0];
      if (pathUsesSessionFlowWorkspace(fullPath) && !getIncomingWorkspaceId(req)) {
        const sess = (req as import('express').Request & { session?: { flowWorkspaceId?: string } }).session;
        const fromSession = sess?.flowWorkspaceId?.trim();
        if (fromSession) {
          proxyReq.setHeader('X-Workspace-Id', fromSession);
        }
      }

      // بعد از express.json() استریم بدنه مصرف شده؛ برای پروکسی باید بدنه را دوباره بنویسیم تا سرویس مقصد آن را دریافت کند
      const body = (req as import('express').Request & { body?: unknown }).body;
      if (body !== undefined && body !== null && ['POST', 'PUT', 'PATCH'].includes(req.method || '')) {
        const bodyData = typeof body === 'string' ? body : JSON.stringify(body);
        const buf = Buffer.from(bodyData, 'utf8');
        proxyReq.setHeader('Content-Length', buf.length);
        proxyReq.write(buf);
      }
    },
    error(err: NodeJS.ErrnoException, req, res) {
      const msg = err.code === 'ECONNREFUSED'
        ? `اتصال به سرویس برقرار نشد (${err.code}). احتمالاً سرویس مقصد روشن نیست.`
        : err.message || err.code || String(err);
      console.error('Proxy error:', msg, req.method, req.url);
      (res as import('express').Response).status(502).json({
        error: 'Bad Gateway',
        message: 'سرویس در دسترس نیست.',
      });
    },
  },
});

export function getApiProxyPath(): string {
  return `${getApiPrefix()}/*`;
}
