import { useState, useEffect } from 'react'
import { MenuItem, Select, FormControl, Typography, useTheme } from '@mui/material'

const AUTH_ME_URL = '/api/v1/sso/me/workflow'
const ACTIVE_ROLE_URL = '/api/v1/sso/active-role'
const APP_NAME = 'workflow'

function formatRoleLabel(roleNotation: string): string {
  const r = String(roleNotation || '')
  const branch = r.split('@')[0]?.split('.').pop() || r
  const labels: Record<string, string> = {
    'workflow-admin': 'مدیر گردش‌کار',
    'app-manager': 'مدیر اپ',
  }
  return labels[branch] || branch
}

export default function WorkflowRoleSwitcher() {
  const [appRoles, setAppRoles] = useState<string[]>([])
  const [activeRole, setActiveRoleState] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const theme = useTheme()

  useEffect(() => {
    let cancelled = false
    fetch(AUTH_ME_URL, { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.ok || !data?.user) return
        const roles = Array.isArray(data.user.roles) ? data.user.roles : []
        setAppRoles(roles)
        setActiveRoleState(data.user.activeRole ?? null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const current = activeRole && appRoles.includes(activeRole) ? activeRole : appRoles[0]

  const handleChange = async (role: string) => {
    if (role === current) return
    setLoading(true)
    try {
      const res = await fetch(ACTIVE_ROLE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ app: APP_NAME, role }),
      })
      if (res.ok) {
        setActiveRoleState(role)
        window.location.reload()
      }
    } finally {
      setLoading(false)
    }
  }

  if (!appRoles || appRoles.length <= 1) return null

  return (
    <FormControl size="small" sx={{ minWidth: 180 }} disabled={loading}>
      <Select
        value={current}
        onChange={(e) => handleChange(e.target.value)}
        displayEmpty
        renderValue={(v) => (
          <Typography variant="body2" color="text.secondary">
            نقش: {formatRoleLabel(v)}
          </Typography>
        )}
        sx={{
          color: theme.palette.text.primary,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
        }}
      >
        {appRoles.map((r) => (
          <MenuItem key={r} value={r}>
            {formatRoleLabel(r)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}
