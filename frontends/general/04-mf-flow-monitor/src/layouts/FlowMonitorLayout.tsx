import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  useMediaQuery,
  useTheme,
  Alert,
  CircularProgress,
} from '@mui/material'
import {
  Menu as MenuIcon,
  Home as HomeIcon,
  Dashboard as DashboardIcon,
  PlayCircle as InstancesIcon,
  WorkOutline as JobsIcon,
  ArrowForward as BackIcon,
  Hub as WorkflowIcon,
} from '@mui/icons-material'
import { useAuth, getLevelLabel, loginHref } from '../context/AuthContext'
import WorkflowRoleSwitcher from '../components/WorkflowRoleSwitcher'
import { PanelSidebarContent, MenuItem, HeaderActions } from '@medu/shared-ui'

const drawerWidth = 280
const AUTH_ME_WORKFLOW_URL = '/api/v1/sso/me/workflow'
const WORKFLOW_STUDIO_URL = 'http://localhost:3020/workflow/'

async function fetchWorkflowAccess(): Promise<'granted' | 'denied' | 'unauthorized'> {
  const res = await fetch(AUTH_ME_WORKFLOW_URL, { credentials: 'include' })
  if (res.status === 401) return 'unauthorized'
  const data = await res.json().catch(() => null)
  if (data?.ok && Array.isArray(data?.user?.roles) && data.user.roles.length > 0) return 'granted'
  return 'denied'
}

interface FlowMonitorLayoutProps {
  children: React.ReactNode
}

export default function FlowMonitorLayout({ children }: FlowMonitorLayoutProps) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accessStatus, setAccessStatus] = useState<'loading' | 'granted' | 'denied' | 'unauthorized'>('loading')

  useEffect(() => {
    let cancelled = false
    fetchWorkflowAccess().then((status) => {
      if (!cancelled) setAccessStatus(status)
    })
    return () => { cancelled = true }
  }, [])

  const hasAccess = accessStatus === 'granted'

  const menuItems: MenuItem[] = useMemo(
    () => [
      { path: '/flow-monitor', text: 'داشبورد', icon: <DashboardIcon /> },
      { path: '/flow-monitor/instances', text: 'همه فرایندها (Admin)', icon: <InstancesIcon /> },
      { path: '/flow-monitor/jobs', text: 'همه وظایف (Admin)', icon: <JobsIcon /> },
      { path: '/workflow', text: 'بازگشت به استودیو گردش‌کار', icon: <HomeIcon /> },
    ],
    []
  )

  useEffect(() => {
    if (accessStatus === 'unauthorized') {
      window.location.href = loginHref()
      return
    }
    if (accessStatus === 'denied') {
      navigate('/', { replace: true })
    }
  }, [accessStatus, navigate])

  if (accessStatus === 'loading') {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }} dir="rtl">
        <CircularProgress />
      </Box>
    )
  }
  if (!hasAccess) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }} dir="rtl">
        <Alert severity="error" sx={{ maxWidth: 400, mx: 'auto' }}>
          شما دسترسی به این بخش را ندارید. این بخش فقط برای کاربران دارای نقش مجاز (مثل مدیر گردش‌کار یا مدیر اپلیکیشن) قابل دسترس است.
        </Alert>
      </Box>
    )
  }

  const handleNavigate = (path: string) => {
    if (path === '/workflow') {
      window.location.href = WORKFLOW_STUDIO_URL
      return
    }
    navigate(path)
    if (isMobile) setMobileOpen(false)
  }

  const sidebarContent = (
    <PanelSidebarContent
      title="پایش گردش‌کار"
      subtitle="پایش فرایندها و وظایف"
      menuItems={menuItems}
      currentPath={location.pathname}
      onNavigate={handleNavigate}
      onItemClick={() => isMobile && setMobileOpen(false)}
    />
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }} dir="rtl">
      {isMobile && (
        <AppBar
          position="fixed"
          elevation={0}
          sx={{
            right: 0,
            left: 'auto',
            width: '100%',
            bgcolor: 'background.paper',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconButton
                color="inherit"
                edge="start"
                onClick={() => setMobileOpen(true)}
                sx={{ color: 'text.primary' }}
              >
                <MenuIcon />
              </IconButton>
              <IconButton size="small" onClick={() => (window.location.href = '/')} sx={{ color: 'text.secondary' }}>
                <BackIcon />
              </IconButton>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WorkflowIcon sx={{ color: '#8B5CF6' }} />
              <Typography variant="h6" fontWeight={600} color="text.primary">
                پایش گردش‌کار
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WorkflowRoleSwitcher />
              <HeaderActions
                user={user ? { first_name: user.fname, last_name: user.lname } : null}
                onLogout={logout}
                showAvatar
              />
            </Box>
          </Toolbar>
        </AppBar>
      )}

      {!isMobile && (
        <Drawer
          variant="permanent"
          anchor="right"
          sx={{
            width: drawerWidth,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: drawerWidth,
              boxSizing: 'border-box',
              borderLeft: 1,
              borderRight: 0,
              borderColor: 'divider',
            },
          }}
        >
          {sidebarContent}
          {user && (
            <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  p: 1.5,
                  mb: 1,
                  borderRadius: 2,
                  bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)'),
                }}
              >
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'secondary.main',
                    color: 'secondary.contrastText',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                  }}
                >
                  {user.fname[0]}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600} sx={{ lineHeight: 1.3 }} noWrap>
                    {user.fname} {user.lname}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {getLevelLabel(user.role.level)}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ mb: 1.5 }}>
                <WorkflowRoleSwitcher />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                <HeaderActions onLogout={logout} />
              </Box>
            </Box>
          )}
        </Drawer>
      )}

      {isMobile && (
        <Drawer
          variant="temporary"
          anchor="right"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ '& .MuiDrawer-paper': { width: drawerWidth, boxSizing: 'border-box' } }}
        >
          {sidebarContent}
        </Drawer>
      )}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: '100%',
          mt: isMobile ? '64px' : 0,
          bgcolor: 'background.default',
          minHeight: '100vh',
        }}
      >
        <Box sx={{ maxWidth: 1400, mx: 'auto', px: { xs: 2, sm: 3, md: 4 }, py: { xs: 3, sm: 4 } }}>
          {children}
        </Box>
      </Box>
    </Box>
  )
}
