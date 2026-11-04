import { Box, IconButton, Avatar, Theme } from '@mui/material'
import { Brightness4, Brightness7, Logout as LogoutIcon } from '@mui/icons-material'
import { useThemeModeSafe } from '../theme'

const headerIconSx = {
  p: { xs: 1, sm: 1.25 },
  color: 'text.secondary',
  '&:hover': {
    color: 'primary.main',
    bgcolor: (t: Theme) =>
      t.palette.mode === 'dark' ? 'rgba(14, 165, 233, 0.12)' : 'rgba(2, 132, 199, 0.08)',
  },
  transition: 'color 0.2s, background-color 0.2s',
}

export interface HeaderActionsProps {
  user?: { first_name?: string; last_name?: string } | null
  onAvatarClick?: () => void
  onLogout?: () => void
  showAvatar?: boolean
}

export function HeaderActions({ user, onAvatarClick, onLogout, showAvatar = false }: HeaderActionsProps) {
  const { mode, toggleMode } = useThemeModeSafe()
  const displayName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : ''

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: { xs: 0.5, sm: 1 },
      }}
    >
      <IconButton
        onClick={toggleMode}
        color="inherit"
        aria-label={mode === 'light' ? 'تغییر به حالت تاریک' : 'تغییر به حالت روشن'}
        sx={headerIconSx}
      >
        {mode === 'light' ? (
          <Brightness4 sx={{ fontSize: { xs: 22, sm: 24 } }} />
        ) : (
          <Brightness7 sx={{ fontSize: { xs: 22, sm: 24 } }} />
        )}
      </IconButton>

      {onLogout && (
        <IconButton
          onClick={onLogout}
          color="inherit"
          aria-label="خروج"
          sx={headerIconSx}
        >
          <LogoutIcon sx={{ fontSize: { xs: 22, sm: 24 } }} />
        </IconButton>
      )}

      {showAvatar && user && (
        <IconButton
          onClick={onAvatarClick}
          sx={{
            p: 0.25,
            '&:hover': { bgcolor: 'transparent' },
          }}
          aria-label="پروفایل"
        >
          <Avatar
            sx={{
              width: { xs: 34, sm: 38 },
              height: { xs: 34, sm: 38 },
              fontSize: '0.9rem',
              fontWeight: 600,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              border: '2px solid',
              borderColor: (t) =>
                t.palette.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)',
              boxShadow: (t) =>
                t.palette.mode === 'dark'
                  ? '0 2px 8px rgba(0,0,0,0.3)'
                  : '0 2px 8px rgba(0,0,0,0.08)',
              cursor: 'pointer',
              transition: 'transform 0.2s, box-shadow 0.2s',
              '&:hover': {
                transform: 'scale(1.05)',
                boxShadow: (t) =>
                  t.palette.mode === 'dark'
                    ? '0 4px 12px rgba(14, 165, 233, 0.2)'
                    : '0 4px 12px rgba(2, 132, 199, 0.15)',
              },
            }}
          >
            {displayName?.charAt(0) || '?'}
          </Avatar>
        </IconButton>
      )}
    </Box>
  )
}
