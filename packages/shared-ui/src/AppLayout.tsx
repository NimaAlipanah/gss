import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import { useOptionalAuth } from './AuthGuard';
import { PageTabsConfig } from './PageTabsLayout';

export interface AppLayoutNavItem {
  path: string;
  label: string;
  icon: ReactNode;
}

export interface AppLayoutProps {
  /** عنوان نمایش‌داده‌شده در هدر */
  title: string;
  /** آیتم‌های منوی سایدبار (در صورت خالی بودن سایدبار رندر نمی‌شود) */
  navItems?: PageTabsConfig[];
  /** المان سمت راست هدر (مثلاً دکمه تغییر تم) */
  headerRightElement?: ReactNode;
  /** محل سایدبار */
  sidebarPosition?: 'left' | 'right';
  /** عرض سایدبار */
  sidebarWidth?: number;
  /** امکان باز/بسته شدن سایدبار با دکمه منو */
  sidebarCollapsible?: boolean;
  /** لینک عنوان به مسیر (اختیاری) */
  titleTo?: string;
  children: ReactNode;
}

const DEFAULT_SIDEBAR_WIDTH = 260;

export function AppLayout({
  title,
  // navItems = [],
  navItems: navItemsProp,
  headerRightElement,
  sidebarPosition = 'right',
  sidebarWidth = DEFAULT_SIDEBAR_WIDTH,
  sidebarCollapsible = true,
  titleTo,
  children,
}: AppLayoutProps) {
  const location = useLocation();
  const auth = useOptionalAuth();
  const authNavItems = auth?.navItems ?? [];
  const navItems = navItemsProp ?? authNavItems;
  const hasSidebar = navItems.length > 0;
  const [sidebarOpen, setSidebarOpen] = useState(true);


  const isSelected = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || (path !== '/' && location.pathname.startsWith(path));
  };

  const showSidebar = hasSidebar && (sidebarOpen || !sidebarCollapsible);
  const effectiveWidth = showSidebar ? sidebarWidth : 0;

  const sidebar = hasSidebar ? (
    <Box
      component="aside"
      sx={{
        width: effectiveWidth,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderLeft: sidebarPosition === 'right' ? 1 : 0,
        borderRight: sidebarPosition === 'left' ? 1 : 0,
        borderColor: 'divider',
        overflow: 'hidden',
        transition: (theme) =>
          theme.transitions.create('width', {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
      }}
    >
      <Box component="nav" sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', p: 1, pt: 2 }}>
        <List disablePadding>
          {navItems.map((item) => (
            <ListItemButton
              key={item.path_pattern}
              component={Link}
              to={item.path_pattern}
              selected={isSelected(item.path_pattern)}
              sx={{
                borderRadius: 1,
                mb: 0.5,
                '&.Mui-selected': { bgcolor: 'action.selected' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
              <ListItemText
                primary={item.title}
                primaryTypographyProps={{
                  fontWeight: 500,
                  noWrap: true,
                  sx: { textAlign: 'right', width: '100%' },
                }}
              />
            </ListItemButton>
          ))}
        </List>
      </Box>
    </Box>
  ) : null;

  const sidebarToggle =
    hasSidebar && sidebarCollapsible ? (
      <IconButton
        color="inherit"
        onClick={() => setSidebarOpen((o) => !o)}
        aria-label={sidebarOpen ? 'بستن منو' : 'باز کردن منو'}
        size="small"
        sx={{ mr: 1 }}
      >
        {sidebarOpen ? <MenuOpenIcon /> : <MenuIcon />}
      </IconButton>
    ) : null;

  const main = (
    <Box component="main" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{ bgcolor: 'background.paper', color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar>
          {sidebarToggle}
          {titleTo ? (
            <Typography
              component={Link}
              to={titleTo}
              variant="h6"
              sx={{ fontWeight: 600, color: 'inherit', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              {title}
            </Typography>
          ) : (
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
          )}
          <Box sx={{ flexGrow: 1 }} />
          {headerRightElement}
        </Toolbar>
      </AppBar>
      <Box sx={{ flex: 1, p: { xs: 2, sm: 3 }, overflow: 'auto' }}>{children}</Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {sidebarPosition === 'right' ? (
        <>
          {sidebar}
          {main}
        </>
      ) : (
        <>
          {main}
          {sidebar}
        </>
      )}
    </Box>
  );
}
