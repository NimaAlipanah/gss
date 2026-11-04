import { useState, useMemo, useEffect } from 'react'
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
  AccountTree as FlowIcon,
  Rule as RuleIcon,
  DynamicForm as FormIcon,
  Assignment as TasksIcon,
  ArrowForward as BackIcon,
  Hub as WorkflowIcon,
  Domain as DomainIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import { workflowHref, workflowLoginHref } from '../utils/workflowBase'
import { PanelSidebarContent, MenuItem, HeaderActions } from '@medu/shared-ui'
import WorkflowRoleSwitcher from '../components/WorkflowRoleSwitcher'
import WorkflowWorkspaceSwitcher from '../components/WorkflowWorkspaceSwitcher'

const drawerWidth = 280
const AUTH_ME_WORKFLOW_URL = '/api/v1/sso/me/workflow'

/** دسترسی بر اساس نقش‌های برگشتی از Gateway برای اپ workflow (نه فقط level). */
async function fetchWorkflowAccess(): Promise<'granted' | 'denied' | 'unauthorized'> {
  const res = await fetch(AUTH_ME_WORKFLOW_URL, { credentials: 'include' })
  if (res.status === 401) return 'unauthorized'
  const data = await res.json().catch(() => null)
  if (data?.ok && Array.isArray(data?.user?.roles) && data.user.roles.length > 0) return 'granted'
  return 'denied'
}

interface WorkflowStudioLayoutProps {
  children: React.ReactNode
}

export default function WorkflowStudioLayout({ children }: WorkflowStudioLayoutProps) {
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
      { path: workflowHref(), text: 'داشبورد', icon: <HomeIcon /> },
      { path: workflowHref('domains'), text: 'مدیریت دامین‌ها', icon: <DomainIcon /> },
      { path: workflowHref('specs/flows'), text: 'تعاریف فلو', icon: <FlowIcon /> },
      { path: workflowHref('specs/rules'), text: 'تعاریف قوانین', icon: <RuleIcon /> },
      { path: workflowHref('specs/forms'), text: 'تعاریف فرم‌ها', icon: <FormIcon /> },
      { path: workflowHref('specs/tasks'), text: 'تعاریف تسک‌ها', icon: <TasksIcon /> },
    ],
    []
  )

  useEffect(() => {
    if (accessStatus === 'unauthorized') {
      window.location.href = workflowLoginHref()
      return
    }
    // در اجرای مستقیم روی :3020، navigate('/') صفحهٔ خالی یا خارج از base می‌سازد؛ پیام عدم دسترسی همان جا نمایش داده می‌شود.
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
    navigate(path)
    if (isMobile) setMobileOpen(false)
  }

  const sidebarContent = (
    <PanelSidebarContent
      title="استودیو گردش‌کار"
      subtitle="مدیریت فرایندها و قوانین"
      menuItems={menuItems}
      currentPath={location.pathname}
      onNavigate={handleNavigate}
      onItemClick={() => isMobile && setMobileOpen(false)}
    />
  )

  const appBar = (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        zIndex: (theme) => theme.zIndex.drawer + 1,
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
        left: 0,
        right: { xs: 0, md: `${drawerWidth}px` },
        width: 'auto',
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', rowGap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {isMobile && (
            <IconButton
              color="inherit"
              edge="start"
              onClick={() => setMobileOpen(true)}
              sx={{ color: 'text.primary' }}
              aria-label="باز کردن منو"
            >
              <MenuIcon />
            </IconButton>
          )}
          <IconButton size="small" onClick={() => navigate('/')} sx={{ color: 'text.secondary' }} aria-label="بازگشت">
            <BackIcon />
          </IconButton>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WorkflowIcon sx={{ color: '#8B5CF6' }} />
          <Typography variant="h6" fontWeight={600} color="text.primary" component="span">
            گردش‌کار
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <WorkflowWorkspaceSwitcher />
          <WorkflowRoleSwitcher />
          <HeaderActions
            user={user ? { first_name: user.fname, last_name: user.lname } : null}
            onLogout={logout}
            showAvatar
          />
        </Box>
      </Toolbar>
    </AppBar>
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }} dir="rtl">
      {appBar}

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
              top: 64,
              height: 'calc(100% - 64px)',
            },
          }}
        >
          {sidebarContent}
          <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box
              onClick={() => navigate('/')}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1.5,
                mb: 2,
                borderRadius: 2,
                cursor: 'pointer',
                bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)'),
                '&:hover': {
                  bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)'),
                },
              }}
            >
              <BackIcon sx={{ color: 'text.secondary' }} />
              <Typography variant="body2" color="text.secondary">
                بازگشت به پنجره واحد
              </Typography>
            </Box>
          </Box>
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
          minWidth: 0,
          mt: '64px',
          bgcolor: 'background.default',
          minHeight: 'calc(100vh - 64px)',
        }}
      >
        <Box sx={{ maxWidth: 1400, mx: 'auto', px: { xs: 2, sm: 3, md: 4 }, py: { xs: 3, sm: 4 } }}>
          {children}
        </Box>
      </Box>
    </Box>
  )
}
