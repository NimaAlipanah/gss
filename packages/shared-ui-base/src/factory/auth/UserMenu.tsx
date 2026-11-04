import { useMemo, useState } from 'react';
import { useAuth, formatRoleLabel, UserMenuShellProvider, roleOrganPathFromNotation } from '../../helpers';
import type { UserMenuProps } from '../../types';



export function UserMenuFactory({
  Box,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  ListSubheader,
  PersonIcon,
  LogoutIcon,
  CheckIcon,
  Icon,
  SpecPresentationView,
}: any) {
  return (function UserMenu({
    apiBase,
    loginRedirectUrl,
    menuButtonIcon,
    menuPresentationSpec,
    productRoles,
    organNameByPath,
  }: UserMenuProps) {
    const { user, appName, appRoles, refreshSession } = useAuth();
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
  
    /** از اسپک محصول — اولویت بالاتر از SSO برای برچسب انسانی */
    const productExact = new Map<string, string>();
    const productBranch = new Map<string, string>();
    const productList = Array.isArray(productRoles) ? productRoles : [];
    for (const row of productList) {
      const notation = typeof row?.notation === 'string' ? row.notation.trim() : '';
      const title = typeof row?.title === 'string' ? row.title.trim() : '';
      if (!notation || !title) continue;
      productExact.set(notation, title);
      const at = notation.indexOf('@');
      const branch = (at === -1 ? notation : notation.slice(0, at)).trim();
      if (branch && !productBranch.has(branch)) productBranch.set(branch, title);
    }

    /** از SSO `app-roles` (Role.title در دیتابیس) */
    const ssoExact = new Map<string, string>();
    const ssoBranch = new Map<string, string>();
    const appRoleList = Array.isArray(appRoles) ? appRoles : [];
    for (const r of appRoleList) {
      const notation = typeof r?.name === 'string' ? r.name.trim() : '';
      const title = typeof r?.title === 'string' && r.title.trim() !== '' ? r.title.trim() : '';
      if (!notation || !title) continue;
      ssoExact.set(notation, title);
      const at = notation.indexOf('@');
      const branch = (at === -1 ? notation : notation.slice(0, at)).trim();
      if (branch && !ssoBranch.has(branch)) ssoBranch.set(branch, title);
    }

    const resolveRoleTitle = (roleNotation: string): string => {
      const role = String(roleNotation || '').trim();
      if (!role) return '';
      const pe = productExact.get(role);
      if (pe) return pe;
      const at = role.indexOf('@');
      const branch = (at === -1 ? role : role.slice(0, at)).trim();
      if (branch) {
        const pb = productBranch.get(branch);
        if (pb) return pb;
      }
      const se = ssoExact.get(role);
      if (se) return se;
      if (branch) {
        const sb = ssoBranch.get(branch);
        if (sb) return sb;
      }
      return formatRoleLabel(role);
    };

    const resolveRoleSubtitle = (roleNotation: string): string => {
      const path = roleOrganPathFromNotation(roleNotation);
      if (!path) return '';
      const name = String(organNameByPath?.[path] ?? '').trim();
      return name || path;
    };

    const displayName = user.displayName || user.username;
    const roles = Array.isArray(user.roles) ? user.roles : [];
    const showRoles = roles.length > 0;
    const roleItems = roles.map((notation) => {
      const roleNotation = String(notation || '');
      return {
        notation: roleNotation,
        title: resolveRoleTitle(roleNotation),
        subtitle: resolveRoleSubtitle(roleNotation),
        isActive: user.activeRole === roleNotation,
      };
    });
    const activeRoleItem =
      user.activeRole && String(user.activeRole).trim() !== ''
        ? {
            notation: String(user.activeRole),
            title: resolveRoleTitle(String(user.activeRole)),
          }
        : null;

    const shellMenuValues = useMemo(
      () =>
        ({
          app: {
            user: {
              displayName,
              username: user.username,
              hasRoles: showRoles,
              /** برای نمایش: آبجکت نقش فعال با عنوان از product roles */
              activeRole: activeRoleItem,
              /** برای سازگاری: نوتیشن خام نقش فعال */
              activeRoleNotation: user.activeRole ?? null,
              activeRoleTitle: activeRoleItem?.title ?? '',
              /** آرایهٔ آبجکت برای تکرار در `list` */
              roles: roleItems,
            },
          },
          /** سازگاری با اسپک‌های قدیمی (کلید تخت) */
          user_display_name: displayName,
          user_username: user.username,
          user_has_roles: showRoles,
          user_active_role: user.activeRole ?? null,
          user_active_role_title: activeRoleItem?.title ?? '',
          /** سازگاری قدیمی: آرایهٔ نوتیشن خام */
          user_roles: roles,
          /** الگوی جدید: آرایهٔ آبجکت نقش */
          user_role_items: roleItems,
        }) as Record<string, unknown>,
      [displayName, user.username, showRoles, user.activeRole, roles, appRoles, productRoles, organNameByPath],
    );

    const menuBody =
      menuPresentationSpec &&
      typeof SpecPresentationView === 'function' ? (
        <UserMenuShellProvider
          value={{
            displayName,
            username: user.username,
            roles,
            roleItems,
            activeRole: user.activeRole,
            switchingRole,
            onSelectRole: (role: string) => {
              void handleSelectRole(role);
            },
            onLogout: () => {
              void handleLogout();
            },
          }}
        >
          <SpecPresentationView variant="menu" spec={menuPresentationSpec} values={shellMenuValues} linkBasePath="" />
        </UserMenuShellProvider>
      ) : null;
  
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
          {typeof menuButtonIcon === 'string' && menuButtonIcon.trim() !== '' && typeof Icon === 'function' ? (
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
          {menuBody ?? (
            <>
              <MenuItem disabled sx={{ opacity: 1, cursor: 'default' }}>
                <ListItemText primary={displayName} secondary={user.username} />
              </MenuItem>
              {showRoles ? (
                <>
                  <Divider />
                  <ListSubheader sx={{ lineHeight: 1.75, fontSize: '0.75rem' }}>نقش‌ها</ListSubheader>
                  {roleItems.map((item) => {
                    const role = item.notation;
                    const isActive = item.isActive;
                    const label = item.title;
                    const secondary =
                      typeof item.subtitle === 'string' && item.subtitle.trim() !== ''
                        ? item.subtitle.trim()
                        : role.length > 48
                          ? `${role.slice(0, 45)}…`
                          : role;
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
                          secondary={secondary}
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
            </>
          )}
        </Menu>
      </Box>
    );
  });

}

