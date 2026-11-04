import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useWorkspace } from '../context/WorkspaceContext'

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export default function WorkspaceSelectorGate({ children }: { children: React.ReactNode }) {
  const { workspaces, activeWorkspaceId, loading, loadError, selectWorkspace, createWorkspace } = useWorkspace()
  const [selectedId, setSelectedId] = useState(activeWorkspaceId || '')
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canEnter = useMemo(() => {
    return Boolean(activeWorkspaceId && workspaces.some((w) => w.id === activeWorkspaceId))
  }, [activeWorkspaceId, workspaces])

  // پیش‌انتخاب فقط در UI؛ ورود فقط با کلیک کاربر
  useEffect(() => {
    if (loading || canEnter || workspaces.length === 0) return
    setSelectedId((prev) => {
      if (prev && workspaces.some((w) => w.id === prev)) return prev
      const def = workspaces.find((w) => w.isDefault)
      return def?.id || workspaces[0]?.id || ''
    })
  }, [loading, canEnter, workspaces])

  if (loading) {
    return (
      <Box sx={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (canEnter) return <>{children}</>

  const handleEnter = () => {
    if (!selectedId) return
    selectWorkspace(selectedId)
    window.location.reload()
  }

  const handleCreate = async () => {
    if (!name.trim()) return
    setSaving(true)
    setError(null)
    try {
      const safeKey = (key || slugify(name)).trim()
      await createWorkspace({ key: safeKey, name: name.trim(), description: description.trim() || undefined })
      window.location.reload()
    } catch (e: any) {
      setError(e?.response?.data?.error || 'ایجاد ورک‌اسپیس انجام نشد')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box sx={{ minHeight: '70vh', display: 'grid', placeItems: 'center' }} dir="rtl">
      <Card sx={{ width: 'min(720px, 95vw)', borderRadius: 3 }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" fontWeight={700} gutterBottom>
            انتخاب یا ایجاد ورک‌اسپیس
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            برای ورود به استودیو ابتدا ورک‌اسپیس را مشخص کنید.
          </Typography>
          {loadError ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {loadError}
            </Alert>
          ) : null}
          <Stack spacing={2.5}>
            <TextField
              select
              label="ورک‌اسپیس‌های موجود"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              fullWidth
            >
              {workspaces.map((w) => (
                <MenuItem key={w.id} value={w.id}>
                  {w.name}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="contained" disabled={!selectedId} onClick={handleEnter}>
              ورود به ورک‌اسپیس
            </Button>
            <Typography variant="subtitle2" color="text.secondary">
              یا ایجاد ورک‌اسپیس جدید
            </Typography>
            <TextField label="نام ورک‌اسپیس" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
            <TextField
              label="کلید ورک‌اسپیس (اختیاری)"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              helperText="اگر خالی بماند از روی نام ساخته می‌شود."
              fullWidth
            />
            <TextField
              label="توضیحات (اختیاری)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
            {error && <Alert severity="error">{error}</Alert>}
            <Button variant="outlined" disabled={saving || !name.trim()} onClick={handleCreate}>
              {saving ? 'درحال ایجاد...' : 'ایجاد و ورود'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}
