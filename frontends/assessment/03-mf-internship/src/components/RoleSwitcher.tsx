import { useMemo, useState } from 'react';
import { FormControl, MenuItem, Select } from '@mui/material';
import { isInternshipSwitcherRoleNotation } from '../api/internshipEffectiveSessionMerge';
import { useAuth } from '../context/AuthContext';

/** سوییچ نقش فعال در SSO برای اپ internship — هم‌تراز با پیش‌ثبت‌نام */
export function RoleSwitcher() {
  const { appRoles, activeRole, setActiveRole, getRoleDisplayLabel } = useAuth();
  const [pending, setPending] = useState(false);

  /** لایهٔ آخر: حتی اگر state آلوده شود، نقش اپ‌های دیگر دیده نشود */
  const roleOptions = useMemo(
    () => (appRoles || []).filter(isInternshipSwitcherRoleNotation),
    [appRoles],
  );
  const current = activeRole && roleOptions.includes(activeRole) ? activeRole : roleOptions[0] ?? '';

  if (roleOptions.length === 0) return null;

  const handleChange = async (role: string) => {
    if (role === current) return;
    setPending(true);
    try {
      await setActiveRole(role);
    } finally {
      setPending(false);
    }
  };

  return (
    <FormControl size="small" sx={{ minWidth: 220 }} disabled={pending}>
      <Select
        value={current}
        onChange={(e) => void handleChange(e.target.value as string)}
        sx={{ bgcolor: 'background.paper' }}
      >
        {roleOptions.map((r) => (
          <MenuItem key={r} value={r} sx={{ whiteSpace: 'normal' }}>
            {getRoleDisplayLabel(r)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
