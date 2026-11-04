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
import { DataGrid, ActionButton } from '@integrated-systems/shared-ui';
import { baseEntityApi, type OrganClass } from '../api/client';

export function OrganClassesList() {
  const navigate = useNavigate();
  const [list, setList] = useState<OrganClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OrganClass | null>(null);
  const [formName, setFormName] = useState('');
  const [formPath, setFormPath] = useState('');
  const [formOrRandId, setFormOrRandId] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchList = useCallback(() => {
    setLoading(true);
    baseEntityApi
      .getOrganClasses({
        page,
        limit,
        status: statusFilter !== '' ? statusFilter : undefined,
      })
      .then((r) => {
        setList(r.data || []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, statusFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setFormPath('');
    setFormOrRandId('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (o: OrganClass) => {
    setEditing(o);
    setFormName(o.name ?? '');
    setFormPath(Array.isArray(o.path) ? o.path[0] ?? '' : '');
    setFormOrRandId(o.orRandId ?? '');
    setFormStatus(o.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      setError('نام طبقه الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const pathArr = formPath.trim() ? [formPath.trim()] : undefined;
      if (editing) {
        await baseEntityApi.updateOrganClass(editing.randId, {
          name: formName.trim(),
          path: pathArr,
          orRandId: formOrRandId.trim() || undefined,
          status: formStatus,
        });
      } else {
        await baseEntityApi.createOrganClass({
          name: formName.trim(),
          path: pathArr,
          or_rand_id: formOrRandId.trim() || undefined,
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

  return (
    <Box>
      <Typography variant="h5" gutterBottom>طبقات سازمانی</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>لیست و CRUD طبقات سازمانی.</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={statusFilter} label="وضعیت" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">همه</MenuItem>
            <MenuItem value="1">فعال</MenuItem>
            <MenuItem value="0">غیرفعال</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>طبقه جدید</Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 1 }} />
      ) : list.length === 0 ? (
        <Typography color="text.secondary">طبقه‌ای یافت نشد.</Typography>
      ) : (
        <>
          <DataGrid<OrganClass>
            columns={[
              { key: 'row', label: 'ردیف', render: (_, i) => (page - 1) * limit + i + 1 },
              { key: 'name', label: 'نام', render: (o) => o.name ?? '—', bold: true },
              { key: 'path', label: 'path', render: (o) => (Array.isArray(o.path) ? o.path.join(', ') : '—') },
              { key: 'orRandId', label: 'or_rand_id', render: (o) => o.orRandId ?? '—' },
              { key: 'status', label: 'وضعیت', render: (o) => (o.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(o) => o.randId}
            onDetailClick={(o) => navigate(`/organ-classes/${o.randId}`)}
            actions={(o) => (
              <>
                <ActionButton icon="open_in_new" label="جزئیات" onClick={() => navigate(`/organ-classes/${o.randId}`)} />
                <ActionButton icon="edit" label="ویرایش" onClick={() => openEdit(o)} />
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
        <DialogTitle>{editing ? 'ویرایش طبقه' : 'طبقه جدید'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
          <TextField margin="dense" label="نام" value={formName} onChange={(e) => setFormName(e.target.value)} required fullWidth />
          <TextField margin="dense" label="path (اولین عنصر)" value={formPath} onChange={(e) => setFormPath(e.target.value)} fullWidth />
          <TextField margin="dense" label="or_rand_id" value={formOrRandId} onChange={(e) => setFormOrRandId(e.target.value)} fullWidth />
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
          <Button variant="contained" onClick={handleSave} disabled={saving}>{saving ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
