import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { DateField } from '@integrated-systems/shared-ui';
import { baseEntityApi, type Role } from '../api/client';

export function RoleDetail() {
  const { roleId } = useParams<{ roleId: string }>();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formScope, setFormScope] = useState('');
  const [formBranch, setFormBranch] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    if (!roleId) return;
    setLoading(true);
    baseEntityApi
      .getRole(roleId)
      .then((r) => setRole(r.data))
      .catch(() => setRole(null))
      .finally(() => setLoading(false));
  }, [roleId]);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = () => {
    if (!role) return;
    setFormName(role.name ?? '');
    setFormTitle(role.title ?? '');
    setFormScope(role.scope ?? '');
    setFormBranch(role.branch ?? '');
    setFormStartDate(role.startDate ? role.startDate.toString().slice(0, 10) : '');
    setFormEndDate(role.endDate ? role.endDate.toString().slice(0, 10) : '');
    setFormStatus(role.status ?? 1);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!roleId || !role) return;
    if (!formName.trim() || !formScope.trim()) return;
    setSaving(true);
    try {
      await baseEntityApi.updateRole(roleId, {
        name: formName.trim(),
        title: formTitle.trim() || undefined,
        scope: formScope.trim(),
        branch: formBranch.trim() || undefined,
        startDate: formStartDate.trim() || undefined,
        endDate: formEndDate.trim() || undefined,
        status: formStatus,
      });
      setDialogOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!roleId) return;
    setDeleting(true);
    try {
      await baseEntityApi.deleteRole(roleId);
      setDeleteConfirmOpen(false);
      navigate('/roles');
    } catch {
      // keep dialog open
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 1 }} />;
  if (!role) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/roles')}>بازگشت</Button>
        <Typography color="text.secondary">نقش یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/roles')} sx={{ mb: 2 }}>بازگشت به لیست نقش‌ها</Button>
      <Typography variant="h5" gutterBottom>{role.name ?? '—'}</Typography>
      {role.title && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{role.title}</Typography>}
      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1" fontWeight="bold">اطلاعات نقش</Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" startIcon={<EditIcon />} onClick={openEdit}>ویرایش</Button>
              <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => setDeleteConfirmOpen(true)}>حذف نقش</Button>
            </Box>
          </Box>
          <Typography><strong>scope:</strong> {role.scope ?? '—'}</Typography>
          <Typography><strong>branch:</strong> {role.branch ?? '—'}</Typography>
          <Typography><strong>بازه:</strong> {role.startDate ? role.startDate.toString().slice(0, 10) : '—'} تا {role.endDate ? role.endDate.toString().slice(0, 10) : '—'}</Typography>
          <Typography><strong>وضعیت:</strong> {role.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          {role.path != null && role.path.length > 0 && (
            <Typography><strong>path:</strong> {Array.isArray(role.path) ? role.path.join(', ') : '—'}</Typography>
          )}
          {role.meta != null && (
            <Typography><strong>meta:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(role.meta)}</Box></Typography>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>ویرایش نقش</DialogTitle>
        <DialogContent>
          <TextField margin="dense" label="نام" value={formName} onChange={(e) => setFormName(e.target.value)} required fullWidth />
          <TextField margin="dense" label="عنوان" value={formTitle} onChange={(e) => setFormTitle(e.target.value)} fullWidth />
          <TextField margin="dense" label="scope" value={formScope} onChange={(e) => setFormScope(e.target.value)} required fullWidth />
          <TextField margin="dense" label="branch" value={formBranch} onChange={(e) => setFormBranch(e.target.value)} fullWidth />
          <DateField margin="dense" calendar="shamsi" label="تاریخ شروع" value={formStartDate} onChange={setFormStartDate} fullWidth />
          <DateField margin="dense" calendar="shamsi" label="تاریخ پایان" value={formEndDate} onChange={setFormEndDate} fullWidth />
          <FormControl fullWidth margin="dense">
            <InputLabel>وضعیت</InputLabel>
            <Select value={formStatus} label="وضعیت" onChange={(e) => setFormStatus(Number(e.target.value))}>
              <MenuItem value={1}>فعال</MenuItem>
              <MenuItem value={0}>غیرفعال</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>انصراف</Button>
          <Button variant="contained" onClick={save} disabled={saving || !formName.trim() || !formScope.trim()}>{saving ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={deleteConfirmOpen} onClose={() => !deleting && setDeleteConfirmOpen(false)}>
        <DialogTitle>تأیید حذف</DialogTitle>
        <DialogContent>
          <Typography>آیا از حذف این نقش اطمینان دارید؟</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>انصراف</Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={deleting}>{deleting ? 'در حال حذف...' : 'حذف'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
