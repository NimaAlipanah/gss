import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useInternshipPermissions } from './useInternshipPermissions';
import {
  canAccessLegacyRoute,
  canViewModule,
  canWriteModule,
  normalizeModuleAccessConfig,
  type InternshipModuleAccessConfig,
} from '../utils/internshipModuleAccess';
import { territoryReportModuleAccess } from '../utils/internshipTerritoryScope';

export function useInternshipModuleAccess() {
  const { effectiveRoles } = useAuth();
  const { moduleAccess } = useInternshipPermissions();

  const config = useMemo(
    () => normalizeModuleAccessConfig((moduleAccess as InternshipModuleAccessConfig | null) ?? null),
    [moduleAccess],
  );

  return useMemo(
    () => ({
      moduleAccess: config,
      effectiveRoles,
      canView: (moduleId: string) => canViewModule(moduleId, config, effectiveRoles),
      canWrite: (moduleId: string) => canWriteModule(moduleId, config, effectiveRoles),
      canAccessLegacyRoute: (legacyRoute: string) =>
        canAccessLegacyRoute(legacyRoute, config, effectiveRoles),
    }),
    [config, effectiveRoles],
  );
}

export function useTerritoryReportModuleAccess(legacyRoute: string) {
  const { effectiveRoles } = useAuth();
  const { moduleAccess } = useInternshipPermissions();
  const config = (moduleAccess as InternshipModuleAccessConfig | null) ?? null;

  return useMemo(
    () => territoryReportModuleAccess(legacyRoute, config, effectiveRoles),
    [legacyRoute, config, effectiveRoles],
  );
}
