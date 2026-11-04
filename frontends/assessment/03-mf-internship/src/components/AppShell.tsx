import { type ReactNode } from 'react';
import {
  AppBar,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Button,
} from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '../context/AuthContext';
import { RoleSwitcher } from './RoleSwitcher';
import { ImpersonationBanner } from './ImpersonationBanner';
import { navItemsForRole } from '../navigation';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';

const DRAWER_WIDTH = 248;

export function AppShell({ children }: { children: ReactNode }) {
  const { activeRoleKey, appRoles, logout } = useAuth();
  const location = useLocation();
  const roleKey = activeRoleKey || (appRoles.length ? 'manager' : 'student');
  const navItems = navItemsForRole(roleKey);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }} color="default" elevation={1}>
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, flexShrink: 0 }}>
            {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
          </Typography>
          <Box sx={{ flex: 1 }} />
          <RoleSwitcher />
          <Button color="inherit" startIcon={<LogoutIcon />} onClick={() => void logout()}>
            خروج
          </Button>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="permanent"
        anchor="right"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        <Toolbar />
        <Box sx={{ overflow: 'auto' }}>
          <List>
            {navItems.map((item) => {
              const selected = location.pathname.startsWith(item.path);
              const disabled = !!item.launchDisabled;
              return (
                <ListItemButton
                  key={item.path}
                  component={disabled ? 'div' : Link}
                  {...(disabled ? {} : { to: item.path })}
                  selected={selected}
                  disabled={disabled}
                  title={item.launchHint}
                  sx={disabled ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    <span className="material-symbols-outlined">{item.icon}</span>
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      disabled ? (
                        <>
                          {item.label}{' '}
                          <Typography component="span" variant="caption" color="text.secondary">
                            (به‌زودی)
                          </Typography>
                        </>
                      ) : (
                        item.label
                      )
                    }
                  />
                </ListItemButton>
              );
            })}
          </List>
        </Box>
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0 }}>
        <Toolbar />
        <ImpersonationBanner />
        <Box sx={{ p: 3 }}>{children}</Box>
      </Box>
    </Box>
  );
}
