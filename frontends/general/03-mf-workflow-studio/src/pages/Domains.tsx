import { useState, useEffect } from 'react'
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Button,
  TextField,
  CircularProgress,
  Alert,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Switch,
  FormControlLabel,
  Stack,
  Divider,
} from '@mui/material'
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Domain as DomainIcon,
} from '@mui/icons-material'
import { domainsApi, Domain } from '../api'

export interface DomainRole {
  key: string
  nameFa: string
}

function parseConfigRoles(config: Record<string, unknown>): DomainRole[] {
  const roles = (config?.roles as DomainRole[] | undefined)
  return Array.isArray(roles)
    ? roles.filter((r) => r && typeof r.key === 'string')
        .map((r) => ({ key: String(r.key).trim(), nameFa: String(r.nameFa ?? r.key).trim() }))
    : []
}

export default function Domains() {
  const [domains, setDomains] = useState<Domain[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingDomain, setEditingDomain] = useState<Domain | null>(null)
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    description: '',
    basename: '',
    config: '{}',
    isActive: true,
    roles: [] as DomainRole[],
  })

  const fetchDomains = async () => {
    try {
      setLoading(true)
      const response = await domainsApi.list()
      setDomains(response.data.items)
      setError(null)
    } catch (err) {
      console.error('Error fetching domains:', err)
      setError('خطا در دریافت لیست دامین‌ها')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDomains()
  }, [])

  const handleOpenDialog = (domain?: Domain) => {
    if (domain) {
      const configObj = typeof domain.config === 'object' && domain.config !== null ? { ...(domain.config as Record<string, unknown>) } : {}
      const roles = parseConfigRoles(configObj)
      delete configObj.roles
      setEditingDomain(domain)
      setFormData({
        id: domain.id,
        name: domain.name,
        description: domain.description || '',
        basename: domain.basename,
        config: JSON.stringify(Object.keys(configObj).length ? configObj : {}, null, 2),
        isActive: domain.isActive,
        roles,
      })
    } else {
      setEditingDomain(null)
      setFormData({
        id: '',
        name: '',
        description: '',
        basename: '',
        config: '{}',
        isActive: true,
        roles: [],
      })
    }
    setDialogOpen(true)
  }

  const handleCloseDialog = () => {
    setDialogOpen(false)
    setEditingDomain(null)
  }

  const handleSave = async () => {
    try {
      let config: Record<string, unknown> = {}
      try {
        config = JSON.parse(formData.config) as Record<string, unknown>
      } catch {
        setError('فرمت JSON تنظیمات نامعتبر است')
        return
      }
      config.roles = formData.roles.filter((r) => r.key.trim() !== '')

      if (editingDomain) {
        await domainsApi.update(editingDomain.id, {
          name: formData.name,
          description: formData.description,
          basename: formData.basename,
          config,
          isActive: formData.isActive,
        })
      } else {
        await domainsApi.create({
          id: formData.id,
          name: formData.name,
          description: formData.description,
          basename: formData.basename,
          config,
        })
      }
      handleCloseDialog()
      fetchDomains()
    } catch (err) {
      console.error('Error saving domain:', err)
      setError('خطا در ذخیره دامین')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('آیا از حذف این دامین اطمینان دارید؟')) return
    try {
      await domainsApi.delete(id)
      fetchDomains()
    } catch (err) {
      console.error('Error deleting domain:', err)
      setError('خطا در حذف دامین')
    }
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            مدیریت دامین‌ها
          </Typography>
          <Typography variant="body1" color="text.secondary">
            تعریف و مدیریت دامین‌های بیزینسی سیستم
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          sx={{ borderRadius: 2 }}
          onClick={() => handleOpenDialog()}
        >
          دامین جدید
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer>
            <Table sx={{ '& .MuiTableCell-root': { textAlign: 'right' } }}>
              <TableHead>
                <TableRow>
                  <TableCell>شناسه</TableCell>
                  <TableCell>نام</TableCell>
                  <TableCell>توضیحات</TableCell>
                  <TableCell>Basename</TableCell>
                  <TableCell>وضعیت</TableCell>
                  <TableCell>عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {domains.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">دامینی یافت نشد</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  domains.map((domain) => (
                    <TableRow key={domain.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <DomainIcon fontSize="small" color="primary" />
                          <Typography variant="body2" fontFamily="monospace">
                            {domain.id}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography fontWeight={500}>{domain.name}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {domain.description || '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={domain.basename} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={domain.isActive ? 'فعال' : 'غیرفعال'}
                          size="small"
                          color={domain.isActive ? 'success' : 'default'}
                        />
                      </TableCell>
                      <TableCell>
                        <Tooltip title="ویرایش">
                          <IconButton size="small" onClick={() => handleOpenDialog(domain)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="حذف">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(domain.id)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingDomain ? `ویرایش دامین: ${editingDomain.name}` : 'ایجاد دامین جدید'}
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="شناسه (یکتا)"
            value={formData.id}
            onChange={(e) => setFormData({ ...formData, id: e.target.value.toLowerCase().replace(/\s/g, '-') })}
            sx={{ mt: 2, mb: 2 }}
            placeholder="مثال: exam-centers"
            disabled={!!editingDomain}
            helperText="این شناسه برای فیلتر کردن فلوها و فرم‌ها استفاده می‌شود"
          />
          <TextField
            fullWidth
            label="نام دامین"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            sx={{ mb: 2 }}
            placeholder="مثال: مراکز آزمون"
          />
          <TextField
            fullWidth
            label="توضیحات"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            sx={{ mb: 2 }}
            multiline
            rows={2}
          />
          <TextField
            fullWidth
            label="Basename"
            value={formData.basename}
            onChange={(e) => setFormData({ ...formData, basename: e.target.value.toLowerCase().replace(/\s/g, '-') })}
            sx={{ mb: 2 }}
            placeholder="مثال: exam-centers"
            helperText="مسیر پایه برای routing در میکروفرانت‌اند"
          />

          <Divider sx={{ my: 3 }} />
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>
            نقش‌های دامنه
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            این نقش‌ها در ویرایشگر فلو برای انتخاب «نقش مسئول» نودها استفاده می‌شوند. کلید همان شناسه نقش در UPro است.
          </Typography>
          <Stack spacing={1} sx={{ mb: 2 }}>
            {formData.roles.map((role, idx) => (
              <Paper key={idx} variant="outlined" sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <TextField
                  size="small"
                  label="کلید (انگلیسی)"
                  value={role.key}
                  onChange={(e) => {
                    const next = [...formData.roles]
                    next[idx] = { ...next[idx], key: e.target.value }
                    setFormData({ ...formData, roles: next })
                  }}
                  placeholder="SCHOOL_MANAGER"
                  sx={{ minWidth: 160 }}
                  dir="ltr"
                />
                <TextField
                  size="small"
                  label="عنوان فارسی"
                  value={role.nameFa}
                  onChange={(e) => {
                    const next = [...formData.roles]
                    next[idx] = { ...next[idx], nameFa: e.target.value }
                    setFormData({ ...formData, roles: next })
                  }}
                  placeholder="مدیر مدرسه"
                  sx={{ flex: 1, minWidth: 140 }}
                />
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => setFormData({ ...formData, roles: formData.roles.filter((_, i) => i !== idx) })}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Paper>
            ))}
          </Stack>
          <Button
            size="small"
            startIcon={<AddIcon />}
            variant="outlined"
            onClick={() => setFormData({ ...formData, roles: [...formData.roles, { key: '', nameFa: '' }] })}
            sx={{ mb: 2 }}
          >
            افزودن نقش
          </Button>

          <Divider sx={{ my: 3 }} />
          <TextField
            fullWidth
            label="تنظیمات اضافی (JSON)"
            value={formData.config}
            onChange={(e) => setFormData({ ...formData, config: e.target.value })}
            sx={{ mb: 2 }}
            multiline
            rows={3}
            placeholder='{"color": "#1976d2", "icon": "school"}'
            helperText="تنظیمات دیگر مثل رنگ و آیکون. نقش‌ها در بخش بالا مدیریت می‌شوند."
          />
          {editingDomain && (
            <FormControlLabel
              control={
                <Switch
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                />
              }
              label="فعال"
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>انصراف</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={!formData.id || !formData.name || !formData.basename}
          >
            ذخیره
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
