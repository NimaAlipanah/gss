import { useState, type ReactNode } from 'react'
import {
  Box,
  Toolbar,
  Typography,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useTheme,
  Theme,
  Collapse,
} from '@mui/material'
import { ExpandLess, ExpandMore } from '@mui/icons-material'

const SIDEBAR_HEADER_SX = (theme: Theme) => ({
  minHeight: { xs: 56, sm: 64 },
  px: 2,
  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
  color: 'white',
  boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
})

interface SidebarHeaderProps {
  title: string
  subtitle?: string
}

export function SidebarHeader({ title, subtitle }: SidebarHeaderProps) {
  const theme = useTheme()
  return (
    <Toolbar sx={SIDEBAR_HEADER_SX(theme)}>
      <Box>
        <Typography variant="h6" component="div" noWrap sx={{ fontWeight: 700, fontSize: { xs: '1rem', sm: '1.125rem' } }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" sx={{ opacity: 0.9 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
    </Toolbar>
  )
}

export interface MenuItem {
  text: string
  path: string
  icon?: ReactNode
  children?: Omit<MenuItem, 'icon' | 'children'>[]
}

interface SidebarNavProps {
  items: MenuItem[]
  currentPath: string
  onNavigate: (path: string) => void
  onItemClick?: () => void
}

export function SidebarNav({ items, currentPath, onNavigate, onItemClick }: SidebarNavProps) {
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    items.forEach((item) => {
      if (item.children && currentPath.startsWith(item.path)) {
        initial[item.path] = true
      }
    })
    return initial
  })

  const handleClick = (path: string) => {
    onNavigate(path)
    onItemClick?.()
  }

  const toggleMenu = (path: string) => {
    setOpenMenus((prev) => ({ ...prev, [path]: !prev[path] }))
  }

  const isSelected = (path: string) => currentPath === path
  const isParentActive = (item: MenuItem) =>
    item.children ? currentPath.startsWith(item.path) : currentPath === item.path

  return (
    <List sx={{ px: 1, py: 2 }}>
      {items.map((item) => {
        const hasChildren = item.children && item.children.length > 0
        const isOpen = openMenus[item.path]
        const parentActive = isParentActive(item)

        return (
          <Box key={item.path}>
            <ListItem disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                selected={!hasChildren && isSelected(item.path)}
                onClick={() => {
                  if (hasChildren) {
                    toggleMenu(item.path)
                  } else {
                    handleClick(item.path)
                  }
                }}
                sx={{
                  py: 1.5,
                  bgcolor: parentActive && hasChildren ? 'action.hover' : undefined,
                }}
              >
                {item.icon && (
                  <ListItemIcon sx={{ minWidth: 40, color: parentActive ? 'primary.main' : 'inherit' }}>
                    {item.icon}
                  </ListItemIcon>
                )}
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontWeight: parentActive ? 600 : 500,
                    fontSize: '0.9375rem',
                  }}
                />
                {hasChildren && (isOpen ? <ExpandLess /> : <ExpandMore />)}
              </ListItemButton>
            </ListItem>

            {hasChildren && (
              <Collapse in={isOpen} timeout="auto" unmountOnExit>
                <List component="div" disablePadding>
                  {item.children!.map((child) => (
                    <ListItem key={child.path} disablePadding sx={{ mb: 0.25 }}>
                      <ListItemButton
                        selected={isSelected(child.path)}
                        onClick={() => handleClick(child.path)}
                        sx={{ py: 1, pr: 2, pl: 6 }}
                      >
                        <ListItemText
                          primary={child.text}
                          primaryTypographyProps={{
                            fontWeight: isSelected(child.path) ? 600 : 400,
                            fontSize: '0.875rem',
                          }}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              </Collapse>
            )}
          </Box>
        )
      })}
    </List>
  )
}

interface PanelSidebarContentProps {
  title: string
  subtitle?: string
  menuItems: MenuItem[]
  currentPath: string
  onNavigate: (path: string) => void
  onItemClick?: () => void
}

export function PanelSidebarContent({
  title,
  subtitle,
  menuItems,
  currentPath,
  onNavigate,
  onItemClick,
}: PanelSidebarContentProps) {
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
      <SidebarHeader title={title} subtitle={subtitle} />
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        <SidebarNav
          items={menuItems}
          currentPath={currentPath}
          onNavigate={onNavigate}
          onItemClick={onItemClick}
        />
      </Box>
    </Box>
  )
}
