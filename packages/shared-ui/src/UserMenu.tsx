import { useState } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Box,
  Divider,
  ListSubheader,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import LogoutIcon from '@mui/icons-material/Logout';
import CheckIcon from '@mui/icons-material/Check';
import { useAuth } from './AuthGuard';
import { Icon } from './Icon';

export interface UserInfo {
  id: number;
  username: string;
  displayName?: string;
  roles?: string[];
}

export interface UserMenuProps {
  /** پایهٔ API برای /me و /logout (مثلاً /api/v1/sso) */
  apiBase: string;
  /** بعد از خروج به این آدرس هدایت شود (مثلاً آدرس صفحهٔ ورود) */
  loginRedirectUrl: string;
  /** نام آیکن Material برای دکمهٔ منو (مثل `account_circle`)؛ پیش‌فرض `person` */
  menuButtonIcon?: string;
}

/** برچسب کوتاه برای نوتیشن نقش IAM (شاخهٔ آخر قبل از @). */
function formatRoleLabel(roleNotation: string): string {
  const r = String(roleNotation || '');
  const at = r.indexOf('@');
  const branch = at === -1 ? r : r.slice(0, at);
  const parts = branch.split('.');
  const leaf = parts[parts.length - 1] || branch;
  return leaf.trim() || r;
}

/**
 * آیکون کاربر در هدر؛ نام، لیست نقش‌های اپ (با activeRole)، خروج.
 * سوییچ نقش: `POST {apiBase}/active-role` با `{ app, role }` (Gateway/SSO).
 */
export function UserMenu({ apiBase, loginRedirectUrl, menuButtonIcon }: UserMenuProps) {
  const { user, appName, refreshSession } = useAuth();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [switchingRole, setSwitchingRole] = useState(false);
  const open = Boolean(anchorEl);

  const handleOpen = (e: React.MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const handleLogout = async () => {
    handleClose();
    try {
      await fetch(`${apiBase}/logout`, { method: 'POST', credentials: 'include' });
    } finally {
      window.location.href = loginRedirectUrl;
    }
  };

  const handleSelectRole = async (role: string) => {
    if (!user || switchingRole) return;
    const active = user.activeRole;
    if (role === active) {
      handleClose();
      return;
    }
    const base = apiBase.replace(/\/+$/, '');
    setSwitchingRole(true);
    try {
      const res = await fetch(`${base}/active-role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ app: appName, role }),
      });
      if (res.ok) {
        await refreshSession();
        handleClose();
      }
    } finally {
      setSwitchingRole(false);
    }
  };

  if (!user) return null;

  const displayName = user.displayName || user.username;
  const roles = Array.isArray(user.roles) ? user.roles : [];
  const showRoles = roles.length > 0;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      <IconButton
        color="inherit"
        onClick={handleOpen}
        aria-label="منوی کاربر"
        aria-controls={open ? 'user-menu' : undefined}
        aria-haspopup="true"
        aria-expanded={open ? 'true' : undefined}
        size="medium"
        disabled={switchingRole}
      >
        {typeof menuButtonIcon === 'string' && menuButtonIcon.trim() !== '' ? (
          <Icon name={menuButtonIcon.trim()} fontSize={24} />
        ) : (
          <PersonIcon />
        )}
      </IconButton>
      <Menu
        id="user-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={switchingRole ? undefined : handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: switchingRole ? { pointerEvents: 'none', opacity: 0.92 } : undefined,
          },
        }}
      >
        <MenuItem disabled sx={{ opacity: 1, cursor: 'default' }}>
          <ListItemText primary={displayName} secondary={user.username} />
        </MenuItem>
        {showRoles ? (
          <>
            <Divider />
            <ListSubheader sx={{ lineHeight: 1.75, fontSize: '0.75rem' }}>نقش‌ها</ListSubheader>
            {roles.map((role) => {
              const isActive = user.activeRole === role;
              const label = formatRoleLabel(role);
              return (
                <MenuItem
                  key={role}
                  dense
                  selected={isActive}
                  onClick={() => void handleSelectRole(role)}
                  disabled={switchingRole}
                >
                  <ListItemIcon sx={{ minWidth: 36 }}>
                    {isActive ? (
                      <CheckIcon fontSize="small" color="primary" />
                    ) : (
                      <Box component="span" sx={{ width: 24, display: 'inline-block' }} />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={label}
                    secondary={role.length > 48 ? `${role.slice(0, 45)}…` : role}
                    secondaryTypographyProps={{
                      variant: 'caption',
                      sx: {
                        display: 'block',
                        maxWidth: 260,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      },
                    }}
                  />
                </MenuItem>
              );
            })}
          </>
        ) : null}
        <Divider />
        <MenuItem onClick={handleLogout} disabled={switchingRole}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>خروج</ListItemText>
        </MenuItem>
      </Menu>
    </Box>
  );
}
