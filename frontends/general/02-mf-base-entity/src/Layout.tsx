import { Outlet } from 'react-router-dom';
import { Box, IconButton, Tooltip } from '@mui/material';

import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import { AppLayout, UserMenu, useThemeMode } from '@integrated-systems/shared-ui';
import { env } from './env';

const { API_SSO, SHELL_ORIGIN } = env;

export function Layout() {
  const { mode, toggleMode } = useThemeMode();

  return (
    <AppLayout
      title="موجودیت‌های پایه"
      sidebarPosition="right"
      titleTo="/"
      headerRightElement={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Tooltip title={mode === 'dark' ? 'تم روشن' : 'تم تاریک'}>
            <IconButton onClick={toggleMode} color="inherit" size="small" aria-label="toggle theme">
              {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>
          </Tooltip>
          <UserMenu
            apiBase={API_SSO}
            loginRedirectUrl={`${SHELL_ORIGIN}/login?returnUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '/base-entity')}`}
          />
        </Box>
      }
    >
      <Box sx={{ p: 2 }}>
        <Outlet />
      </Box>
    </AppLayout>
  );
}
