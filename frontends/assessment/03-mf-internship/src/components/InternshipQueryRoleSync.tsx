/**
 * Re-fetches React Query slices when SSO active role changes (RoleSwitcher / impersonation).
 */
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { INTERNSHIP_ACTIVE_ROLE_CHANGED } from '../legacy/internshipRoleSwitchSync';

export function InternshipQueryRoleSync() {
  const { activeRole } = useAuth();
  const qc = useQueryClient();
  const lastRoleRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = lastRoleRef.current;
    lastRoleRef.current = activeRole;
    if (prev === null || prev === activeRole) return;
    void qc.invalidateQueries({ queryKey: ['internship'] });
    void qc.invalidateQueries({ queryKey: ['internshipMonitoring'] });
  }, [activeRole, qc]);

  useEffect(() => {
    const onRoleChanged = () => {
      void qc.invalidateQueries({ queryKey: ['internship'] });
      void qc.invalidateQueries({ queryKey: ['internshipMonitoring'] });
    };
    window.addEventListener(INTERNSHIP_ACTIVE_ROLE_CHANGED, onRoleChanged);
    return () => window.removeEventListener(INTERNSHIP_ACTIVE_ROLE_CHANGED, onRoleChanged);
  }, [qc]);

  return null;
}
