import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ACTIVE_ROLE_URL,
  APP_NAME,
  AUTH_LOGOUT_URL,
  AUTH_ME_URL,
  LOGIN_PATH,
  VISIBLE_SECTIONS_URL,
} from '../api/config';
import { getOrganLocalIdsByPaths, getOrganNamesByPaths } from '../api/baseEntity';
import {
  clearInternshipSessionSnapshot,
  fetchInternshipSessionOrSnapshot,
  publishInternshipSessionSnapshot,
  type InternshipSessionPayload,
} from '../api/sessionSnapshot';
import { orgPathFromNotation, orgPathTier, roleKeyFromNotation } from '../roles';
import {
  formatSchoolNameWithLocalId,
  lookupOrganLocalIdInMap,
} from '../utils/schoolDisplayName';
import { getInternshipRoleDisplayParts } from '../utils/internshipRoleDisplay';
import { fetchRoleTitlesBySpecs, isWeakEnglishRoleTitle } from '../utils/roleTitleResolver';
import { getFlowCatalog, type InternshipFlowCatalogDto } from '../api/internship';
import { alignInternshipSessionWithEffectiveAccess } from '../api/internshipEffectiveSession';
import { isInternshipSwitcherRoleNotation } from '../api/internshipEffectiveSessionMerge';
import { env } from '../env';
import { syncInternshipAfterActiveRoleChange } from '../legacy/internshipRoleSwitchSync';

export interface VisibleSection {
  id: number;
  section_key: string;
  path_full: string | null;
  label?: string | null;
}

interface SessionUser {
  id: number | string;
  username?: string;
  displayName?: string;
  roles?: string[];
  activeRole?: string | null;
}

export interface ImpersonationState {
  active: true;
  app: string;
  activeRole: string | null;
  expiresAt: string;
  target: { id: string; displayName: string; natcode: string; roles: string[] };
  original: { id: string; displayName: string };
}

interface RefreshSessionOptions {
  force?: boolean;
}

interface AuthContextType {
  user: SessionUser | null;
  loading: boolean;
  visibleSections: VisibleSection[] | null;
  appRoles: string[];
  activeRole: string | null;
  /** کلید نقش پایهٔ فعال (manager/region_expert/...) */
  activeRoleKey: string | null;
  effectiveRoles: string[];
  impersonation: ImpersonationState | null;
  getRoleDisplayLabel: (roleNotation: string) => string;
  getRoleDisplayParts: (roleNotation: string) => { title: string; organName: string };
  roleTitleBySpec: Record<string, string>;
  /** فلو منتشرشده — reviewStages و iamRoleBindings از flow-runtime */
  flowCatalog: InternshipFlowCatalogDto | null;
  refreshSession: (options?: RefreshSessionOptions) => Promise<void>;
  setActiveRole: (role: string | null) => Promise<void>;
  logout: () => Promise<void>;
  hasComponentAccess: (routeSpaPath: string, componentTechnicalName: string) => boolean;
}

export const AuthContext = createContext<AuthContextType | null>(null);

let refreshSessionInflight: Promise<void> | null = null;
let visibleSectionsInflight: Promise<void> | null = null;
let visibleSectionsLoaded = false;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [visibleSections, setVisibleSections] = useState<VisibleSection[] | null>(null);
  const [appRoles, setAppRoles] = useState<string[]>([]);
  const [activeRole, setActiveRoleState] = useState<string | null>(null);
  const [impersonation, setImpersonation] = useState<ImpersonationState | null>(null);
  const [organNameByPath, setOrganNameByPath] = useState<Record<string, string>>({});
  const [organLocalIdByPath, setOrganLocalIdByPath] = useState<Record<string, string>>({});
  const [roleTitleBySpec, setRoleTitleBySpec] = useState<Record<string, string>>({});
  const [flowCatalog, setFlowCatalog] = useState<InternshipFlowCatalogDto | null>(null);
  const initialSessionHydrationRef = useRef(true);

  const fetchVisibleSections = useCallback(async (force = false) => {
    if (!force && visibleSectionsLoaded) return;
    if (visibleSectionsInflight && !force) return visibleSectionsInflight;

    visibleSectionsInflight = (async () => {
      try {
        const res = await fetch(VISIBLE_SECTIONS_URL, { credentials: 'include', cache: 'no-store' });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok && Array.isArray(json.sections)) setVisibleSections(json.sections);
        else setVisibleSections([]);
        visibleSectionsLoaded = true;
      } catch {
        setVisibleSections([]);
        visibleSectionsLoaded = true;
      } finally {
        visibleSectionsInflight = null;
      }
    })();

    return visibleSectionsInflight;
  }, []);

  const applySessionPayload = useCallback(
    async (json: InternshipSessionPayload) => {
      if (!json?.ok || !json.user) {
        setUser(null);
        setVisibleSections(null);
        setAppRoles([]);
        setActiveRoleState(null);
        setOrganNameByPath({});
        setOrganLocalIdByPath({});
        setRoleTitleBySpec({});
        setFlowCatalog(null);
        setImpersonation(null);
        visibleSectionsLoaded = false;
        return;
      }

      const u = json.user as SessionUser;
      let roles: string[] = [];
      let activeRole: string | null = null;
      try {
        let aligned = await alignInternshipSessionWithEffectiveAccess(u, { persistToSso: true });
        if (!aligned.filtered) {
          await new Promise((r) => setTimeout(r, 400));
          aligned = await alignInternshipSessionWithEffectiveAccess(u, { persistToSso: true });
        }
        if (aligned.filtered) {
          roles = aligned.roles.filter(isInternshipSwitcherRoleNotation);
          activeRole =
            aligned.activeRole && roles.includes(aligned.activeRole)
              ? aligned.activeRole
              : roles[0] ?? null;
        }
        publishInternshipSessionSnapshot({
          ...json,
          user: { ...u, roles, activeRole },
        });
      } catch {
        publishInternshipSessionSnapshot({
          ...json,
          user: { ...u, roles: [], activeRole: null },
        });
      }

      setAppRoles(roles);
      setActiveRoleState(activeRole);
      setUser({ ...u, roles, activeRole });

      const roleSpecs = roles
        .map((r) => String(r || '').split('@')[0]?.trim() || '')
        .filter(Boolean);
      const titles = await fetchRoleTitlesBySpecs(roleSpecs);
      if (Object.keys(titles).length > 0) {
        setRoleTitleBySpec((prev) => ({ ...prev, ...titles }));
      }

      const paths = roles.map(orgPathFromNotation).filter(Boolean) as string[];
      if (paths.length) {
        const [names, localIds] = await Promise.all([
          getOrganNamesByPaths(paths),
          getOrganLocalIdsByPaths(paths),
        ]);
        setOrganNameByPath((prev) => ({ ...prev, ...names }));
        setOrganLocalIdByPath((prev) => ({ ...prev, ...localIds }));
      }

      await fetchVisibleSections();

      const impRaw = json.impersonation;
      if (impRaw && typeof impRaw === 'object' && (impRaw as { active?: unknown }).active === true) {
        setImpersonation({
          ...(impRaw as ImpersonationState),
          activeRole: activeRole ?? (impRaw as ImpersonationState).activeRole,
        });
      } else {
        setImpersonation(null);
      }
    },
    [fetchVisibleSections],
  );

  const refreshSession = useCallback(
    async (options?: RefreshSessionOptions) => {
      if (refreshSessionInflight && !options?.force) return refreshSessionInflight;

      refreshSessionInflight = (async () => {
        try {
          if (options?.force) {
            clearInternshipSessionSnapshot();
            visibleSectionsLoaded = false;
          }

          // ابتدا session را رفرش می‌کنیم تا Gateway نقش‌های internship را در session
          // ببیند، سپس flow-catalog را می‌زنیم. اگر برعکس شود، در cold-start فراخوانی
          // flow-catalog قبل از نوشته‌شدن نقش‌ها به session می‌رسد و 403 می‌گیرد.
          if (!options?.force) {
            try {
              const session = await fetchInternshipSessionOrSnapshot(AUTH_ME_URL);
              await applySessionPayload(session.payload);
              const flowCatalogRes = await getFlowCatalog().catch(() => null);
              setFlowCatalog(flowCatalogRes?.data ?? null);
              return;
            } catch {
              /* fall through to hard refresh */
            }
          }

          const res = await fetch(AUTH_ME_URL, { credentials: 'include', cache: 'no-store' });
          const json = (await res.json().catch(() => null)) as InternshipSessionPayload | null;
          if (res.ok && json?.ok && json.user) {
            await applySessionPayload(json);
            const flowCatalogRes = await getFlowCatalog().catch(() => null);
            setFlowCatalog(flowCatalogRes?.data ?? null);
          } else {
            setUser(null);
            setVisibleSections(null);
            setAppRoles([]);
            setActiveRoleState(null);
            setOrganNameByPath({});
            setOrganLocalIdByPath({});
            setRoleTitleBySpec({});
            setFlowCatalog(null);
            setImpersonation(null);
            visibleSectionsLoaded = false;
          }
        } finally {
          setLoading(false);
        }
      })().finally(() => {
        refreshSessionInflight = null;
      });

      return refreshSessionInflight;
    },
    [applySessionPayload],
  );

  useEffect(() => {
    const force = initialSessionHydrationRef.current;
    initialSessionHydrationRef.current = false;
    refreshSession({ force }).catch(() => setLoading(false));
  }, [refreshSession]);

  const setActiveRole = useCallback(
    async (role: string | null) => {
      const notation = role ? String(role).trim() : null;
      if (notation && !appRoles.includes(notation)) return;
      try {
        const res = await fetch(ACTIVE_ROLE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ app: APP_NAME, role: notation }),
        });
        if (res.ok) {
          setActiveRoleState(notation);
          setUser((prev) => (prev ? { ...prev, activeRole: notation } : prev));
          await refreshSession({ force: true });
          await syncInternshipAfterActiveRoleChange();
        }
      } catch {
        /* noop */
      }
    },
    [appRoles, refreshSession],
  );

  const logout = useCallback(async () => {
    await fetch(AUTH_LOGOUT_URL, { method: 'POST', credentials: 'include' }).catch(() => undefined);
    window.location.href = LOGIN_PATH;
  }, []);

  const hasComponentAccess = useCallback(
    (_routeSpaPath: string, _componentTechnicalName: string) => {
      if (env.SECTIONS_FILTER_DISABLED) return true;
      const secs = visibleSections;
      if (!secs?.length) return true;
      return true;
    },
    [visibleSections],
  );

  const activeRoleKey = activeRole ? roleKeyFromNotation(activeRole) : null;

  const getRoleDisplayParts = useCallback(
    (notation: string) => {
      const parts = getInternshipRoleDisplayParts(notation);
      const spec = String(notation || '').split('@')[0]?.trim() || '';
      const dynamicTitle = spec ? roleTitleBySpec[spec] : undefined;
      const raw = parts.organName?.trim();
      const pathKey = raw ? raw.replace(/^ir2o2/i, 'IR2O2') : '';
      const mapped = raw ? organNameByPath[raw] ?? organNameByPath[pathKey] : undefined;
      const useDynamic =
        dynamicTitle && !isWeakEnglishRoleTitle(dynamicTitle) ? dynamicTitle : undefined;
      const titled = useDynamic ? { ...parts, title: useDynamic } : parts;
      const baseOrganName = mapped ?? parts.organName;
      const organName =
        pathKey && orgPathTier(pathKey) === 'school'
          ? formatSchoolNameWithLocalId(
              baseOrganName,
              lookupOrganLocalIdInMap(organLocalIdByPath, pathKey),
            )
          : baseOrganName;
      return organName !== parts.organName ? { ...titled, organName } : titled;
    },
    [organNameByPath, organLocalIdByPath, roleTitleBySpec],
  );

  const getRoleDisplayLabel = useCallback(
    (notation: string) => {
      const { title, organName } = getRoleDisplayParts(notation);
      return organName ? `${title} — ${organName}` : title;
    },
    [getRoleDisplayParts],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        visibleSections,
        appRoles,
        activeRole,
        activeRoleKey,
        effectiveRoles: activeRole ? [activeRole] : appRoles,
        impersonation,
        getRoleDisplayLabel,
        getRoleDisplayParts,
        roleTitleBySpec,
        flowCatalog,
        refreshSession,
        setActiveRole,
        logout,
        hasComponentAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
