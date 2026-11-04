import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useOptionalAuth } from '../../../helpers';
import type { AppLayoutProps } from '../../../types';


const DEFAULT_SIDEBAR_WIDTH = 260;

export function AppLayoutFactory({
  BaseBox,
  BaseAppBar,
  BaseToolbar,
  BaseTypography,
  BaseList,
  BaseListItemButton,
  BaseListItemIcon,
  BaseListItemText,
  BaseIconButton,
  MenuIcon,
  MenuOpenIcon,
}: {
  BaseBox: React.ComponentType<any>;
  BaseAppBar: React.ComponentType<any>;
  BaseToolbar: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
  BaseList: React.ComponentType<any>;
  BaseListItemButton: React.ComponentType<any>;
  BaseListItemIcon: React.ComponentType<any>;
  BaseListItemText: React.ComponentType<any>;
  BaseIconButton: React.ComponentType<any>;
  MenuIcon: React.ComponentType<any>;
  MenuOpenIcon: React.ComponentType<any>;
}) {
  return function AppLayout({
    title,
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
      <BaseBox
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
          transition: (theme: any) =>
            theme.transitions.create('width', {
              easing: theme.transitions.easing.sharp,
              duration: theme.transitions.duration.enteringScreen,
            }),
        }}
      >
        <BaseBox component="nav" sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', p: 1, pt: 2 }}>
          <BaseList disablePadding>
            {navItems.map((item) => (
              <BaseListItemButton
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
                <BaseListItemIcon sx={{ minWidth: 40 }}>{item.icon}</BaseListItemIcon>
                <BaseListItemText
                  primary={item.title}
                  primaryTypographyProps={{
                    fontWeight: 500,
                    noWrap: true,
                    sx: { textAlign: 'right', width: '100%' },
                  }}
                />
              </BaseListItemButton>
            ))}
          </BaseList>
        </BaseBox>
      </BaseBox>
    ) : null;

    const sidebarToggle =
      hasSidebar && sidebarCollapsible ? (
        <BaseIconButton
          color="inherit"
          onClick={() => setSidebarOpen((o) => !o)}
          aria-label={sidebarOpen ? 'بستن منو' : 'باز کردن منو'}
          size="small"
          sx={{ mr: 1 }}
        >
          {sidebarOpen ? <MenuOpenIcon /> : <MenuIcon />}
        </BaseIconButton>
      ) : null;

    const main = (
      <BaseBox component="main" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <BaseAppBar
          position="static"
          elevation={0}
          sx={{ bgcolor: 'background.paper', color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}
        >
          <BaseToolbar>
            {sidebarToggle}
            {titleTo ? (
              <BaseTypography
                component={Link}
                to={titleTo}
                variant="h6"
                sx={{ fontWeight: 600, color: 'inherit', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
              >
                {title}
              </BaseTypography>
            ) : (
              <BaseTypography variant="h6" sx={{ fontWeight: 600 }}>
                {title}
              </BaseTypography>
            )}
            <BaseBox sx={{ flexGrow: 1 }} />
            {headerRightElement}
          </BaseToolbar>
        </BaseAppBar>
        <BaseBox sx={{ flex: 1, p: { xs: 2, sm: 3 }, overflow: 'auto' }}>{children}</BaseBox>
      </BaseBox>
    );

    return (
      <BaseBox sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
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
      </BaseBox>
    );
  };
}
