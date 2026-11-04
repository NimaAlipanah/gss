/**
 * Lightweight role switcher overlay for the legacy prototype host.
 * Uses SSO active-role API and re-bootstraps the prototype session on change.
 */
import { useCallback, useMemo, useState } from 'react';
import { isInternshipSwitcherRoleNotation } from '../api/internshipEffectiveSessionMerge';
import { useAuth } from '../context/AuthContext';

/** فاصله از بالا وقتی نوار پایلوت/تست ستاد نمایش داده می‌شود */
const IMPERSONATION_ROLE_BAR_TOP = '5.75rem';

export function LegacyRoleBar() {
  const { user, appRoles, activeRole, setActiveRole, getRoleDisplayLabel, impersonation } = useAuth();
  const [pending, setPending] = useState(false);
  const impersonating = Boolean(impersonation);

  const roles = useMemo(
    () => (appRoles || []).filter(isInternshipSwitcherRoleNotation),
    [appRoles],
  );
  const mode = user ? 'real' : 'demo';

  const current = useMemo(() => {
    if (activeRole && roles.includes(activeRole)) return activeRole;
    return roles[0] ?? '';
  }, [activeRole, roles]);

  const labelFor = useCallback(
    (notation: string) => getRoleDisplayLabel(notation),
    [getRoleDisplayLabel],
  );

  if (mode !== 'real' || roles.length <= 1) return null;

  const handleChange = async (notation: string) => {
    if (!notation || notation === current || pending) return;
    setPending(true);
    try {
      await setActiveRole(notation);
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      className={
        impersonating
          ? 'fixed left-3 z-[1400] flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/95 px-2.5 py-1.5 shadow-lg backdrop-blur-sm'
          : 'fixed top-3 left-3 z-[9999] flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/95 px-2.5 py-1.5 shadow-lg backdrop-blur-sm'
      }
      style={impersonating ? { top: IMPERSONATION_ROLE_BAR_TOP } : undefined}
      dir="rtl"
    >
      <span className="material-symbols-outlined text-base text-slate-500">swap_horiz</span>
      <label className="text-[0.72rem] text-slate-500 whitespace-nowrap" htmlFor="legacy-role-select">
        نقش فعال
      </label>
      <select
        id="legacy-role-select"
        className="min-w-[14rem] max-w-[26rem] rounded-lg border border-slate-200 bg-white px-2 py-1 text-[0.78rem] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-60"
        value={current}
        disabled={pending}
        title={labelFor(current)}
        onChange={(e) => void handleChange(e.target.value)}
      >
        {roles.map((r) => (
          <option key={r} value={r} title={labelFor(r)}>
            {labelFor(r)}
          </option>
        ))}
      </select>
    </div>
  );
}
