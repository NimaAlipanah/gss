import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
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
import AddIcon from '@mui/icons-material/Add';
import { DataGrid, ActionButton, DateField } from '@integrated-systems/shared-ui';
import { baseEntityApi, type Role } from '../api/client';

export function RolesList() {
  const navigate = useNavigate();
  const [list, setList] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [formName, setFormName] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formScope, setFormScope] = useState('');
  const [formBranch, setFormBranch] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchList = useCallback(() => {
    setLoading(true);
    baseEntityApi
      .getRoles({
        page,
        limit,
        status: statusFilter !== '' ? statusFilter : undefined,
        scope: scopeFilter.trim() || undefined,
      })
      .then((r) => {
        setList(r.data || []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, statusFilter, scopeFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setFormTitle('');
    setFormScope('');
    setFormBranch('');
    setFormStartDate('');
    setFormEndDate('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (r: Role) => {
    setEditing(r);
    setFormName(r.name ?? '');
    setFormTitle(r.title ?? '');
    setFormScope(r.scope ?? '');
    setFormBranch(r.branch ?? '');
    setFormStartDate(r.startDate ? r.startDate.toString().slice(0, 10) : '');
    setFormEndDate(r.endDate ? r.endDate.toString().slice(0, 10) : '');
    setFormStatus(r.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formName.trim() || !formScope.trim()) {
      setError('نام و scope الزامی هستند.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await baseEntityApi.updateRole(editing.randId, {
          name: formName.trim(),
          title: formTitle.trim() || undefined,
          scope: formScope.trim(),
          branch: formBranch.trim() || undefined,
          startDate: formStartDate.trim() || undefined,
          endDate: formEndDate.trim() || undefined,
          status: formStatus,
        });
      } else {
        await baseEntityApi.createRole({
          name: formName.trim(),
          title: formTitle.trim() || undefined,
          scope: formScope.trim(),
          branch: formBranch.trim() || undefined,
          start_date: formStartDate.trim() || undefined,
          end_date: formEndDate.trim() || undefined,
          status: formStatus,
        });
      }
      setDialogOpen(false);
      fetchList();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await baseEntityApi.deleteRole(deleteTarget.randId);
      setDeleteTarget(null);
      fetchList();
    } catch {
      // keep dialog open
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>نقش‌ها</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>لیست و CRUD نقش‌ها. name و scope الزامی هستند.</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <TextField size="small" label="scope" value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)} sx={{ minWidth: 140 }} />
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={statusFilter} label="وضعیت" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">همه</MenuItem>
            <MenuItem value="1">فعال</MenuItem>
            <MenuItem value="0">غیرفعال</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>نقش جدید</Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 1 }} />
      ) : list.length === 0 ? (
        <Typography color="text.secondary">نقشی یافت نشد.</Typography>
      ) : (
        <>
          <DataGrid<Role>
            columns={[
              { key: 'row', label: 'ردیف', render: (_, i) => (page - 1) * limit + i + 1 },
              { key: 'name', label: 'نام', render: (r) => r.name ?? '—', bold: true },
              { key: 'title', label: 'عنوان', render: (r) => r.title ?? '—' },
              { key: 'scope', label: 'scope', render: (r) => r.scope ?? '—' },
              { key: 'branch', label: 'branch', render: (r) => r.branch ?? '—' },
              { key: 'status', label: 'وضعیت', render: (r) => (r.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(r) => r.randId}
            onDetailClick={(r) => navigate(`/roles/${r.randId}`)}
            actions={(r) => (
              <>
                <ActionButton icon="open_in_new" label="جزئیات" onClick={() => navigate(`/roles/${r.randId}`)} />
                <ActionButton icon="edit" label="ویرایش" onClick={() => openEdit(r)} />
                <ActionButton icon="delete" label="حذف" onClick={() => setDeleteTarget(r)} variant="danger" />
              </>
            )}
          />
          {total > limit && (
            <Box sx={{ mt: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
              <Button size="small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>قبلی</Button>
              <Typography variant="body2">صفحه {page} از {Math.ceil(total / limit)}</Typography>
              <Button size="small" disabled={page >= Math.ceil(total / limit)} onClick={() => setPage((p) => p + 1)}>بعدی</Button>
            </Box>
          )}
        </>
      )}
      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'ویرایش نقش' : 'نقش جدید'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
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
          <Button variant="contained" onClick={handleSave} disabled={saving || !formName.trim() || !formScope.trim()}>{saving ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)}>
        <DialogTitle>تأیید حذف</DialogTitle>
        <DialogContent>
          <Typography>آیا از حذف نقش «{deleteTarget?.name ?? '—'}» اطمینان دارید؟</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>انصراف</Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={deleting}>{deleting ? 'در حال حذف...' : 'حذف'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
