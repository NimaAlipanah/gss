import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  Menu,
  MenuItem,
  Select,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { MoreVert as MoreIcon } from '@mui/icons-material'
import { useWorkspace } from '../context/WorkspaceContext'

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export default function WorkflowWorkspaceSwitcher() {
  const { workspaces, activeWorkspaceId, selectWorkspace, createWorkspace, resetToWorkspacePicker } =
    useWorkspace()
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!workspaces.length || !activeWorkspaceId) return null

  const closeMenu = () => setMenuAnchor(null)

  const handleCreate = async () => {
    if (!name.trim()) return
    setSaving(true)
    setError(null)
    try {
      const safeKey = (key || slugify(name)).trim()
      await createWorkspace({ key: safeKey, name: name.trim(), description: description.trim() || undefined })
      setCreateOpen(false)
      setName('')
      setKey('')
      setDescription('')
      window.location.reload()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setError(err?.response?.data?.error || 'ایجاد ورک‌اسپیس انجام نشد')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <Select
            value={activeWorkspaceId}
            onChange={(e) => {
              selectWorkspace(e.target.value)
              window.location.reload()
            }}
            renderValue={(v) => {
              const selected = workspaces.find((w) => w.id === v)
              return <Typography variant="body2">ورک‌اسپیس: {selected?.name || '-'}</Typography>
            }}
          >
            {workspaces.map((w) => (
              <MenuItem key={w.id} value={w.id}>
                {w.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Tooltip title="مدیریت ورک‌اسپیس">
          <IconButton size="small" onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label="مدیریت ورک‌اسپیس">
            <MoreIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeMenu} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <MenuItem
          onClick={() => {
            closeMenu()
            resetToWorkspacePicker()
          }}
        >
          بازگشت به صفحه انتخاب ورک‌اسپیس
        </MenuItem>
        <MenuItem
          onClick={() => {
            closeMenu()
            setError(null)
            setCreateOpen(true)
          }}
        >
          ایجاد ورک‌اسپیس جدید…
        </MenuItem>
      </Menu>

      <Dialog open={createOpen} onClose={() => !saving && setCreateOpen(false)} fullWidth maxWidth="sm" dir="rtl">
        <DialogTitle>ایجاد ورک‌اسپیس جدید</DialogTitle>
        <DialogContent>
          <StackFields
            name={name}
            setName={setName}
            keyVal={key}
            setKey={setKey}
            description={description}
            setDescription={setDescription}
            error={error}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCreateOpen(false)} disabled={saving}>
            انصراف
          </Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving || !name.trim()}>
            {saving ? 'در حال ایجاد…' : 'ایجاد و ورود'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

function StackFields(props: {
  name: string
  setName: (v: string) => void
  keyVal: string
  setKey: (v: string) => void
  description: string
  setDescription: (v: string) => void
  error: string | null
}) {
  const { name, setName, keyVal, setKey, description, setDescription, error } = props
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
      <TextField label="نام ورک‌اسپیس" value={name} onChange={(e) => setName(e.target.value)} fullWidth autoFocus />
      <TextField
        label="کلید ورک‌اسپیس (اختیاری)"
        value={keyVal}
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
    </Box>
  )
}
