import { useState, useEffect, useMemo, useCallback } from 'react';
import type {
  AccessObject, AccessObjectUser, AppRolePresentation, AuthGuardProps, VisibleSection
} from '../../types';
import {
  canonicalPathBase, joinAppBasenamePath, hashFragment, normalizeComponentHashSegment, AccessCtx,
  filterPageTabsByRoles,
  fetchJson,
  AppAccessGateProvider,
  AppErrorPagesProvider,
  MinimalForbiddenFallback,
  MinimalNotFoundFallback,
} from '../../helpers';



export function AuthGuardFactory({
  Box,
  CircularProgress,
  LoginRequiredPage,
  ForbiddenPage = MinimalForbiddenFallback,
  NotFoundPage = MinimalNotFoundFallback,
  InternalServerErrorPage,
  BadGatewayPage,
  ServiceUnavailablePage,
  GatewayTimeoutPage,
}: any) {
  return (function AuthGuard({ loginHref, loginMessage, navItems = [], env, children }: AuthGuardProps) {

    const [status, setStatus] = useState<'loading' | 'authenticated' | 'unauthenticated'>('loading');
    const [user, setUser] = useState<AccessObjectUser | null>(null)
    const [appRoles, setAppRoles] = useState<AppRolePresentation[]>([])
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
          const res = await fetchJson<{ roles?: unknown }>(
            `${apiBase}/app-roles/${appName}`,
            { credentials: 'include', skipAccessGate: true },
          );
          if (cancelled) return;
          const raw = Array.isArray(res?.roles) ? res.roles : [];
          const normalized = raw
            .map((item) => {
              if (!item || typeof item !== 'object') return null;
              const o = item as Record<string, unknown>;
              const name = typeof o.name === 'string' ? o.name.trim() : '';
              if (!name) return null;
              return {
                id: typeof o.id === 'string' || typeof o.id === 'number' ? o.id : undefined,
                name,
                title: typeof o.title === 'string' ? o.title : null,
                description: typeof o.description === 'string' ? o.description : null,
              } as AppRolePresentation;
            })
            .filter((x): x is AppRolePresentation => x !== null);
          setAppRoles(normalized);
        } catch {
          if (!cancelled) setAppRoles([]);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [apiBase, appName]);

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
        appRoles,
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
        appRoles,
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
            ServerErrorPages={
              InternalServerErrorPage &&
              BadGatewayPage &&
              ServiceUnavailablePage &&
              GatewayTimeoutPage
                ? {
                    500: InternalServerErrorPage,
                    502: BadGatewayPage,
                    503: ServiceUnavailablePage,
                    504: GatewayTimeoutPage,
                  }
                : undefined
            }
          >
            {children}
          </AppAccessGateProvider>
        </AppErrorPagesProvider>
      </AccessCtx.Provider>
    );

  });

}

