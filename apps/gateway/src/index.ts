import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { sessionMiddleware, SESSION_COOKIE_NAME } from './config/session';
import { requestLog } from './middleware/requestLog';
import { authMiddleware } from './middleware/auth';
import { impersonationExpiryMiddleware } from './middleware/impersonationExpiry';
import { accessControlMiddleware } from './middleware/accessControl';
import { internshipVocationalRolesMiddleware } from './middleware/internshipVocationalRoles';
import { apiRegistryMiddleware } from './middleware/apiRegistry';
import { apiProxy } from './routes/proxy';
import { batchHandler } from './routes/batch';
import { getApiPrefix, getSsoUrl, getIamUrl } from './config/services';
import { loadPathPatternConfigs, startPathPatternsRefreshInterval } from './services/pathPatternsCache';
import { organPathMatches } from './lib/roleNotation';

const app = express();
const PORT = Number(process.env.GATEWAY_PORT) || 4000;
/** 0.0.0.0 تا سامانه‌های داخلی (مثل سیدا) و Postman از IP لوکال به ESP برسند */
const HOST = String(process.env.GATEWAY_HOST || '0.0.0.0').trim() || '0.0.0.0';

/** پشت nginx/LB تا rate-limit per-IP از X-Forwarded-For باشد، نه IP پروکسی. */
app.set('trust proxy', 1);

// سلامت بدون Redis/session — برای LB و عیب‌یابی زیر بار
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'gateway' });
});

// CORS برای فرانت پنجره و میکروفرانت‌ها
app.use(cors({ origin: true, credentials: true }));
/** پیش‌فرض express.json حدود ۱۰۰kb است؛ بارگذاری مدارک (base64) و بدنه‌های بزرگ‌تر از Gateway رد می‌شد (413). */
app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());
app.use(sessionMiddleware);

const gatewayRateLimitWindowMs = Number(process.env.GATEWAY_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
const gatewayRateLimitMax = Number(process.env.GATEWAY_RATE_LIMIT_MAX || 10_000);

app.use(
  rateLimit({
    windowMs: gatewayRateLimitWindowMs,
    max: gatewayRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health',
  }),
);

app.use(requestLog);

/** استعلام سشن و نقش‌ها برای یک اپ خاص — فقط roleهای مرتبط با آن اپ را برمی‌گرداند */
// app.get(`${getApiPrefix()}/auth/me/:appName`, async (req, res) => {
//   const sessionUser = req.session?.user;
//   if (!sessionUser) {
//     res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
//     return;
//   }

//   const appName = String(req.params.appName ?? '').trim();
//   if (!appName) {
//     res.status(400).json({ ok: false, error: 'Bad Request', message: 'نام اپ الزامی است.' });
//     return;
//   }

//   const allRoles: string[] = Array.isArray(sessionUser.roles) ? sessionUser.roles : [];
//   let filteredRoles: string[] = allRoles;

//   /** بخش دوم برنچ = اسکوپ اپ (مثلاً apps.<scope>.roles.xxx → scope) */
//   const getBranchScope = (roleNotation: string): string => {
//     const branch = roleNotation.split('@')[0] || '';
//     const parts = branch.split('.');
//     return parts[1] ?? '';
//   };

//   if (appName === 'exam-centers') {
//     filteredRoles = allRoles.filter((r) => {
//       if (!r || !r.includes('@')) return false;
//       const scope = getBranchScope(r);
//       return scope === 'final' || scope === 'exam-centers' || scope === 'exam_centers';
//     });
//   } else if (appName === 'workflow') {
//     filteredRoles = allRoles.filter((r) => r && r.includes('@') && getBranchScope(r) === 'workflow');
//   } else {
//     try {
//       const url = `${getSsoUrl().replace(/\/+$/, '')}/api/v1/sso/app-roles/${encodeURIComponent(appName)}`;
//       const resp = await fetch(url);
//       if (resp.ok) {
//         const json = (await resp.json().catch(() => null)) as { roles?: { name?: string }[] } | null;
//         const appRoleNames = Array.isArray(json?.roles)
//           ? json!.roles!.map((r) => (typeof r?.name === 'string' ? r.name.split('@')[0] : '')).filter((n) => n.length > 0)
//           : [];
//         if (appRoleNames.length > 0) {
//           filteredRoles = allRoles.filter((r) => appRoleNames.includes(r.split('@')[0]));
//         }
//       }
//     } catch (err) {
//       console.error('Gateway auth/me app filter error:', err);
//     }
//   }

//   const activeRole =
//     req.session?.activeRoleByApp?.[appName] && filteredRoles.includes(req.session.activeRoleByApp[appName])
//       ? req.session.activeRoleByApp[appName]
//       : null;
//   const orgPath =
//     activeRole && activeRole.includes('@') ? [activeRole.split('@')[1]] : [];

//   res.json({
//     ok: true,
//     user: {
//       id: sessionUser.id,
//       username: sessionUser.username,
//       displayName: sessionUser.displayName,
//       roles: filteredRoles,
//       activeRole,
//       orgPath,
//     },
//   });
// });

/** active-role روی SSO پیاده‌سازی شده و از طریق پروکسی زیر به همان Redis/سشن دسترسی دارد. */

const FLOW_WORKSPACE_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * ذخیرهٔ ورک‌اسپیس فلو در سشن (برای تزریق خودکار X-Workspace-Id به flow-runtime و سرویس پیش‌ثبت‌نام در پروکسی).
 * فرانت استودیو پس از انتخاب ورک‌اسپیس این endpoint را با credentials فراخوانی می‌کند.
 */
app.post(`${getApiPrefix()}/session/flow-workspace`, (req, res) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }
  const raw = req.body?.workspaceId;
  if (raw === null || raw === undefined || raw === '') {
    delete req.session!.flowWorkspaceId;
    req.session!.save((err) => {
      if (err) {
        console.error('Session save error (flow-workspace clear):', err);
        res.status(500).json({ ok: false, message: 'خطای ذخیره سشن.' });
        return;
      }
      res.json({ ok: true, workspaceId: null });
    });
    return;
  }
  if (typeof raw !== 'string' || !FLOW_WORKSPACE_UUID_RE.test(raw.trim())) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'workspaceId باید UUID معتبر باشد.' });
    return;
  }
  req.session!.flowWorkspaceId = raw.trim().toLowerCase();
  req.session!.save((err) => {
    if (err) {
      console.error('Session save error (flow-workspace):', err);
      res.status(500).json({ ok: false, message: 'خطای ذخیره سشن.' });
      return;
    }
    res.json({ ok: true, workspaceId: req.session!.flowWorkspaceId });
  });
});

app.get(`${getApiPrefix()}/session/flow-workspace`, (req, res) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  res.json({ ok: true, workspaceId: req.session?.flowWorkspaceId ?? null });
});

/** بخش‌های فرانت قابل مشاهده برای کاربر لاگین‌شده بر اساس نقش‌ها و spec ایمپورت‌شده در IAM */
// app.get(`${getApiPrefix()}/auth/me/:appName/visible-sections`, async (req, res) => {
//   const sessionUser = req.session?.user;
//   if (!sessionUser) {
//     res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.', sections: [] });
//     return;
//   }

//   const appName = String(req.params.appName ?? '').trim();
//   if (!appName) {
//     res.status(400).json({ ok: false, error: 'Bad Request', message: 'نام اپ الزامی است.', sections: [] });
//     return;
//   }

//   const allRoles: string[] = Array.isArray(sessionUser.roles) ? sessionUser.roles : [];
//   let filteredRoles: string[] = allRoles;
//   try {
//     const ssoUrl = getSsoUrl().replace(/\/+$/, '');
//     const appRolesResp = await fetch(`${ssoUrl}/api/v1/sso/app-roles/${encodeURIComponent(appName)}`);
//     if (appRolesResp.ok) {
//       const json = (await appRolesResp.json().catch(() => null)) as { roles?: { name?: string }[] } | null;
//       const appRoleNames = Array.isArray(json?.roles)
//         ? json!.roles!.map((r) => (typeof r?.name === 'string' ? r.name : '')).filter((n) => n.length > 0)
//         : [];

//       if (appRoleNames.length > 0) {
//         filteredRoles = allRoles.filter((r) => appRoleNames.map((n) => n.split('@')[0]).includes(r.split('@')[0]));
//       }

//     }
//   } catch (err) {
//     console.error('Gateway visible-sections app filter error:', err);
//   }

//   try {
//     const iamUrl = getIamUrl().replace(/\/+$/, '');
//     const sectionsResp = await fetch(
//       `${iamUrl}/api/v1/iam/frontend-spec/sections?frontend_slug=${encodeURIComponent(appName)}`
//     );
//     if (!sectionsResp.ok) {
//       res.json({ ok: true, sections: [] });
//       return;
//     }
//     const sectionsJson = (await sectionsResp.json().catch(() => null)) as {
//       data?: Array<{ id: number; frontend_slug: string; section_key: string; path_full: string | null; label: string | null; sort_order: number; allowed_roles: string[] }>;
//     } | null;
//     const allSections = Array.isArray(sectionsJson?.data) ? sectionsJson!.data! : [];

//     const visible = allSections.filter((s) => {
//       const allowed = Array.isArray(s.allowed_roles) ? s.allowed_roles : [];
//       if (allowed.length === 0) return true;

//       return allowed.some((role) => {
//         const roleMatches = filteredRoles.filter((r) => r.split('@')[0] === role.split('@')[0])
//         if (roleMatches.length === 0) return false;

//         const pathMatches = roleMatches.filter((r) => organPathMatches(r.split('@')[1], role.split('@')[1]))
//         if (pathMatches.length === 0) return false;

//         return true;
//       });
//     }).map((s) => ({
//       id: s.id,
//       section_key: s.section_key,
//       path_full: s.path_full,
//       label: s.label,
//       allowed_roles: s.allowed_roles
//     }));
//     res.json({ ok: true, sections: visible });
//   } catch (err) {
//     console.error('Gateway visible-sections IAM fetch error:', err);
//     res.json({ ok: true, sections: [] });
//   }
// });

/** خروج: سشن از Redis حذف و کوکی پاک می‌شود. فرانت بعد از فراخوانی state را خالی و به لاگین هدایت می‌کند. */
// app.post(`${getApiPrefix()}/auth/logout`, (req, res) => {
//   req.session.destroy((err) => {
//     if (err) {
//       console.error('Gateway logout session destroy error:', err);
//       res.status(500).json({ ok: false, error: 'خطای سرور.' });
//       return;
//     }
//     res.clearCookie(SESSION_COOKIE_NAME, { path: '/', httpOnly: true });
//     res.status(200).json({ ok: true });
//   });
// });

/** BFF/Batch: با یک درخواست چند API از سرویس‌ها فراخوانی و نتیجه‌ها ترکیب می‌شود. نیاز به سشن دارد. */
app.post(`${getApiPrefix()}/batch`, authMiddleware, (req, res, next) => {
  batchHandler(req, res).catch(next);
});

// پروکسی API: انقضای impersonation (قبل از auth تا session.user به‌روز شود) → احراز هویت → ثبت/وضعیت API → کنترل دسترسی → پروکسی
app.use(
  getApiPrefix(),
  impersonationExpiryMiddleware,
  authMiddleware,
  internshipVocationalRolesMiddleware,
  apiRegistryMiddleware,
  accessControlMiddleware,
  apiProxy,
);

// مسیر نادرست API
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Not Found', path: req.path });
  }
  next();
});

function start() {
  app.listen(PORT, HOST, () => {
    console.log(`Gateway listening on http://${HOST}:${PORT}`);
    console.log(`  Health: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/health`);
    console.log(`  API:    http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}${getApiPrefix()}/...`);
    console.log(
      `  Partner ESP: ${getApiPrefix()}/<service>/partner/* (no SSO session; upstream Bearer)`,
    );
  });

  // بارگذاری الگوهای مسیر و رفرش دوره‌ای در پس‌زمینه تا اتصال به DB سرور را مسدود نکند
  loadPathPatternConfigs()
    .then(() => startPathPatternsRefreshInterval())
    .catch((err) => console.error('Gateway: initial path patterns load failed', err));
}
start();
