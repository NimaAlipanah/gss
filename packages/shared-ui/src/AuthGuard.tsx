import { createContext, useState, useEffect, type ReactNode, useContext, useMemo, useCallback } from 'react';
import { Box, CircularProgress } from '@mui/material';
import {
  AppAccessGateProvider,
  AppErrorPagesProvider,
} from '@integrated-systems/shared-ui-base';
import { BadGatewayPage } from './BadGatewayPage';
import { ForbiddenPage } from './ForbiddenPage';
import { GatewayTimeoutPage } from './GatewayTimeoutPage';
import { InternalServerErrorPage } from './InternalServerErrorPage';
import { LoginRequiredPage } from './LoginRequiredPage';
import { NotFoundPage } from './NotFoundPage';
import { ServiceUnavailablePage } from './ServiceUnavailablePage';
import { fetchJson } from './utils/client';
import { PageTabsConfig } from './PageTabsLayout';
import { filterPageTabsByRoles } from './pageTabsRoleFilter';

export interface AuthGuardProps {
  /** پایهٔ API برای /me (مثلاً /api/v1/sso) */
  // apiBase: string;
  /** آدرس کامل صفحهٔ ورود (معمولاً شامل returnUrl) */
  loginHref: string;
  // appName: string;
  navItems?: PageTabsConfig[];
  /** متن پیام در صورت عدم ورود */
  loginMessage?: string;
  env: {
    APP_BASENAME: string;
    SECTIONS_FILTER_DISABLED: boolean;
    APP_NAME: string;
    API_SSO: string;
  }
  children: ReactNode;
}

/** یک بخش مجاز از پاسخ visible-sections (هم‌خوان با IAM frontend_access_sections) */
export interface VisibleSection {
  path_full: string;
  section_key: string;
  allowed_roles: string[];
}

interface AccessObjectUser {
  id: string;
  username: string;
  roles: string[];
  displayName?: string;
  orgPath: string[];
  activeRole: string | null;
};

export interface AccessObject {
  user: AccessObjectUser | null;
  sections: VisibleSection[];
  /** همان env.APP_NAME — برای سوییچ نقش. */
  appName: string;
  /** پایهٔ API SSO. */
  apiBase: string;
  /** مسیر نسبی داخل اپ (مثلاً `/rules`)؛ با بخش‌های بدون fragment در path_full تطبیق می‌دهد. */
  hasSectionAccess: (spaPath: string) => boolean;
  /** دسترسی سطح کامپوننت: همان مسیر مسیر + fragment #نام_فنی (مثل ایمپورت IAM). */
  hasComponentAccess: (routeSpaPath: string, componentTechnicalName: string) => boolean;
  /** تطبیق مستقیم با section_key سلسله‌مراتبی (صفحه/مسیر/کامپوننت). */
  hasSectionKeyAccess: (sectionKey: string) => boolean;
  /** اگر حداقل یکی از مسیرهای نسبی داخل اپ (بدون #) در بخش‌های مجاز باشد. */
  hasAnySectionAccess: (spaPaths: string[]) => boolean;
  navItems: PageTabsConfig[];
  /** بارگذاری مجدد کاربر/بخش‌ها از `me/:appName/visible-sections` (مثلاً بعد از سوییچ نقش). */
  refreshSession: () => Promise<void>;
}




export function joinAppBasenamePath(basename: string, spaPath: string): string {
  const p = spaPath.startsWith('/') ? spaPath : `/${spaPath}`;
  const b = (basename || '').replace(/\/+$/, '');
  return `${b}${p}`.replace(/\/+/g, '/');
}

/** پایهٔ مسیر بدون #؛ برای URL کامل فقط pathname (+ search) برمی‌گردد. */
export function canonicalPathBase(pathFull: string): string {
  if (!pathFull) return '';
  const noHash = pathFull.split('#')[0].trim();
  try {
    if (noHash.includes('://')) {
      const u = new URL(noHash);
      const path = u.pathname + u.search;
      return path.replace(/\/+$/, '') || '/';
    }
  } catch {
    /* ignore */
  }
  return noHash.replace(/\/+$/, '') || '/';
}

function hashFragment(pathFull: string): string {
  const i = pathFull.indexOf('#');
  return i === -1 ? '' : pathFull.slice(i + 1);
}

/** هم‌تراز با normalize fragment در IAM (pathFullWithComponentNameHash). */
function normalizeComponentHashSegment(name: string): string {
  return name.trim().replace(/\//g, '-').replace(/\s+/g, '-');
}

const AccessCtx = createContext<AccessObject | null>(null);

// Hooks
export function useAuth() {
  const v = useContext(AccessCtx);
  if (!v) throw new Error("useAuth must be used within <AuthGuard>");
  return v;
}

/** برای کامپوننت‌های UI که دسترسی IAM اختیاری دارند؛ خارج از AuthGuard مقدار `null` است. */
export function useOptionalAuth(): AccessObject | null {
  return useContext(AccessCtx);
}



/**
 * اگر کاربر لاگین نکرده باشد فقط صفحهٔ «ورود اجباری» نمایش می‌دهد؛ در غیر این صورت children را رندر می‌کند.
 */
export function AuthGuard({ loginHref, loginMessage, navItems = [], env, children }: AuthGuardProps) {

  const [status, setStatus] = useState<'loading' | 'authenticated' | 'unauthenticated'>('loading');
  const [user, setUser] = useState<AccessObjectUser | null>(null)
  const [sections, setSections] = useState<VisibleSection[]>([])

  const {
    SECTIONS_FILTER_DISABLED: disableSectionsFilter,
    API_SSO: apiBase,
    APP_NAME: appName,
  } = env;

  const applySessionPayload = useCallback(
    (res: { user: AccessObjectUser; sections: VisibleSection[] }) => {
      setUser(res.user);
      setSections(res.sections);
      const isAuth: boolean = disableSectionsFilter
        ? !!res.user?.id?.length
        : !!res.user?.id?.length && !!res.sections?.length;
      setStatus(isAuth ? 'authenticated' : 'unauthenticated');
    },
    [disableSectionsFilter],
  );

  const refreshSession = useCallback(async () => {
    const res = await fetchJson<{ ok: boolean; user: AccessObjectUser; sections: VisibleSection[] }>(
      `${apiBase}/me/${appName}/visible-sections`,
      { credentials: 'include', skipAccessGate: true },
    );
    applySessionPayload(res);
  }, [apiBase, appName, applySessionPayload]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetchJson<{ ok: boolean; user: AccessObjectUser; sections: VisibleSection[] }>(
          `${apiBase}/me/${appName}/visible-sections`,
          { credentials: 'include', skipAccessGate: true },
        );
        if (cancelled) return;
        applySessionPayload(res);
      } catch {
        if (!cancelled) setStatus('unauthenticated');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiBase, appName, applySessionPayload]);

  const appBasename = env?.APP_BASENAME || '';

  const hasSectionAccess = useCallback(
    (spaPath: string) => {
      if (disableSectionsFilter) return true;
      const want = canonicalPathBase(joinAppBasenamePath(appBasename, spaPath));
      return sections.some((sec) => {
        const base = canonicalPathBase(sec.path_full);
        return base === want && hashFragment(sec.path_full) === '';
      });
    },
    [disableSectionsFilter, sections, appBasename]
  );

  const hasComponentAccess = useCallback(
    (routeSpaPath: string, componentTechnicalName: string) => {
      if (disableSectionsFilter) return true;
      const name = (componentTechnicalName || '').trim();
      if (!name) return hasSectionAccess(routeSpaPath);
      const wantBase = canonicalPathBase(joinAppBasenamePath(appBasename, routeSpaPath));
      const wantHash = normalizeComponentHashSegment(name);
      return sections.some((sec) => {
        const base = canonicalPathBase(sec.path_full);
        const h = hashFragment(sec.path_full);
        return base === wantBase && h === wantHash;
      });
    },
    [disableSectionsFilter, sections, appBasename, hasSectionAccess]
  );

  const hasSectionKeyAccess = useCallback(
    (sectionKey: string) => {
      if (disableSectionsFilter) return true;
      const k = (sectionKey || '').trim();
      if (!k) return false;
      return sections.some((sec) => sec.section_key === k);
    },
    [disableSectionsFilter, sections]
  );

  const hasAnySectionAccess = useCallback(
    (spaPaths: string[]) => {
      if (disableSectionsFilter) return true;
      if (!spaPaths?.length) return false;
      return spaPaths.some((spaPath) => {
        const want = canonicalPathBase(joinAppBasenamePath(appBasename, spaPath));
        return sections.some((sec) => {
          const base = canonicalPathBase(sec.path_full);
          return base === want && hashFragment(sec.path_full) === '';
        });
      });
    },
    [disableSectionsFilter, sections, appBasename]
  );

  const accessValue: AccessObject = useMemo(
    () => ({
      user,
      sections,
      appName,
      apiBase,
      hasSectionAccess,
      hasComponentAccess,
      hasSectionKeyAccess,
      hasAnySectionAccess,
      refreshSession,
      navItems: filterPageTabsByRoles(navItems, user?.roles, user?.activeRole).filter((item) =>
        item.routes?.some((route) => route.tabView && !route.disabled && route.path)
          ? hasAnySectionAccess(
              item.routes?.filter((route) => route.tabView && !route.disabled && route.path).map((route) => `${item.path_pattern}${route.path}`)
            )
          : hasSectionAccess(item.path_pattern)
      ),
    }),
    [
      user,
      sections,
      appName,
      apiBase,
      hasSectionAccess,
      hasComponentAccess,
      hasSectionKeyAccess,
      hasAnySectionAccess,
      refreshSession,
      navItems,
      user?.roles,
      user?.activeRole,
    ],
  );


  if (status === 'loading') {
    return (
      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (status === 'unauthenticated') {
    return <LoginRequiredPage loginHref={loginHref} message={loginMessage} />;
  }

  return (
    <AccessCtx.Provider value={accessValue}>
      <AppErrorPagesProvider
        value={{
          ForbiddenPage,
          NotFoundPage,
          InternalServerErrorPage,
          BadGatewayPage,
          ServiceUnavailablePage,
          GatewayTimeoutPage,
        }}
      >
        <AppAccessGateProvider
          ForbiddenPage={ForbiddenPage}
          ServerErrorPages={{
            500: InternalServerErrorPage,
            502: BadGatewayPage,
            503: ServiceUnavailablePage,
            504: GatewayTimeoutPage,
          }}
        >
          {children}
        </AppAccessGateProvider>
      </AppErrorPagesProvider>
    </AccessCtx.Provider>
  );
}


