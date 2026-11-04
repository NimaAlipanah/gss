/**
 * Keeps legacy store slices and React Query caches aligned after SSO active-role changes.
 */
import { clearInternshipSessionSnapshot } from '../api/sessionSnapshot';
import { clearSchoolCapacityCache } from '../api/schoolCapacity';
import { queryClient } from '../lib/queryClient';
import { invalidateTimingCasesCache } from './timingCasesCache';
import { clearRemoteModelsBootstrap } from './remoteModelsBootstrap';
import { bootstrapRealSession } from './legacyAuth';

type RefreshSessionFn = (options?: { force?: boolean }) => Promise<void>;

export const INTERNSHIP_ACTIVE_ROLE_CHANGED = 'internship:active-role-changed';

function dispatchActiveRoleChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(INTERNSHIP_ACTIVE_ROLE_CHANGED));
  } catch {
    /* noop */
  }
}

function invalidateInternshipQueries(): void {
  void queryClient.invalidateQueries({ queryKey: ['internship'] });
  void queryClient.invalidateQueries({ queryKey: ['internshipMonitoring'] });
}

function clearLegacySchoolCapacityCache(): void {
  if (typeof window === 'undefined') return;
  const fn = (window as unknown as Record<string, unknown>).__INTERNSHIP_CLEAR_SCHOOL_CAPACITY_CACHE__;
  if (typeof fn === 'function') fn();
}

/** Call after SSO active role is persisted and session refresh has completed. */
export async function syncInternshipAfterActiveRoleChange(): Promise<void> {
  clearSchoolCapacityCache();
  clearLegacySchoolCapacityCache();
  invalidateTimingCasesCache();
  clearRemoteModelsBootstrap();
  invalidateInternshipQueries();

  await bootstrapRealSession({ force: true }).catch(() => undefined);
  dispatchActiveRoleChanged();
}

/**
 * After impersonation start/stop: bypass the in-memory session snapshot, reload AuthContext,
 * then re-bootstrap legacy + React Query (same path as role switch).
 */
export async function syncInternshipAfterImpersonationChange(
  refreshSession: RefreshSessionFn,
): Promise<void> {
  clearInternshipSessionSnapshot();
  await refreshSession({ force: true });
  await syncInternshipAfterActiveRoleChange();
}
