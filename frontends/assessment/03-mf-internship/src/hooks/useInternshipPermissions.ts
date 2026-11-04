import { useCallback, useEffect, useState } from 'react';
import { internshipApiFetch } from '../api/internshipApiFetch';
import { useAuth } from '../context/AuthContext';
import type { InternshipModuleAccessConfig } from '../utils/internshipModuleAccess';

type PermissionsResponse = {
  ok?: boolean;
  moduleAccess?: InternshipModuleAccessConfig;
};

const PERMISSIONS_TTL_MS = 120_000;
let permissionsCached: {
  at: number;
  userKey: string;
  config: InternshipModuleAccessConfig;
} | null = null;
let permissionsInflight: Promise<InternshipModuleAccessConfig> | null = null;

function permissionsUserKey(user: { id?: number | string } | null): string {
  return String(user?.id ?? 'anon');
}

async function fetchModuleAccessConfig(
  userKey: string,
  force = false,
): Promise<InternshipModuleAccessConfig> {
  if (
    !force &&
    permissionsCached &&
    permissionsCached.userKey === userKey &&
    Date.now() - permissionsCached.at < PERMISSIONS_TTL_MS
  ) {
    return permissionsCached.config;
  }

  if (permissionsInflight && !force) return permissionsInflight;

  permissionsInflight = (async () => {
    const res = await internshipApiFetch('/config/permissions');
    const json = (await res.json().catch(() => ({}))) as PermissionsResponse;
    const config =
      res.ok && json.ok !== false ? (json.moduleAccess ?? { byRoleSpec: {} }) : { byRoleSpec: {} };
    permissionsCached = { at: Date.now(), userKey, config };
    return config;
  })().finally(() => {
    permissionsInflight = null;
  });

  return permissionsInflight;
}

export function invalidateInternshipPermissionsCache(): void {
  permissionsCached = null;
}

export function useInternshipPermissions() {
  const { user, loading: authLoading } = useAuth();
  const [moduleAccess, setModuleAccess] = useState<InternshipModuleAccessConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(
    async (force = false) => {
      if (!user) {
        setModuleAccess(null);
        return;
      }
      setLoading(true);
      setError(false);
      try {
        const config = await fetchModuleAccessConfig(permissionsUserKey(user), force);
        setModuleAccess(config);
      } catch {
        setModuleAccess({ byRoleSpec: {} });
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setModuleAccess(null);
      setLoading(false);
      return;
    }
    void refresh();
  }, [authLoading, user, refresh]);

  useEffect(() => {
    const onUpdated = () => {
      invalidateInternshipPermissionsCache();
      void refresh(true);
    };
    window.addEventListener('internship:permissions-updated', onUpdated);
    return () => window.removeEventListener('internship:permissions-updated', onUpdated);
  }, [refresh]);

  return {
    moduleAccess,
    permissionsLoading: authLoading || loading,
    permissionsError: error,
    refreshPermissions: refresh,
  };
}
