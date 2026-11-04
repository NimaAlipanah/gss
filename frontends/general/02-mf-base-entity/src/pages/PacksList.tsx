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
import { baseEntityApi, type Pack } from '../api/client';

export function PacksList() {
  const navigate = useNavigate();
  const [list, setList] = useState<Pack[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [prRandIdFilter, setPrRandIdFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Pack | null>(null);
  const [formPrRandId, setFormPrRandId] = useState('');
  const [formPath, setFormPath] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchList = useCallback(() => {
    setLoading(true);
    baseEntityApi
      .getPacks({
        page,
        limit,
        status: statusFilter !== '' ? statusFilter : undefined,
        pr_rand_id: prRandIdFilter.trim() || undefined,
      })
      .then((r) => {
        setList(r.data || []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, statusFilter, prRandIdFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setFormPrRandId('');
    setFormPath('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (p: Pack) => {
    setEditing(p);
    setFormPrRandId(p.prRandId ?? '');
    setFormPath(Array.isArray(p.path) ? p.path[0] ?? '' : '');
    setFormStatus(p.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const pathArr = formPath.trim() ? [formPath.trim()] : undefined;
      if (editing) {
        await baseEntityApi.updatePack(editing.randId, {
          prRandId: formPrRandId.trim() || undefined,
          path: pathArr,
          status: formStatus,
        });
      } else {
        await baseEntityApi.createPack({
          pr_rand_id: formPrRandId.trim() || undefined,
          path: pathArr,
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

  const personLabel = (p: Pack) =>
    ([p.personFirstName, p.personLastName].filter(Boolean).join(' ') || p.personNationalCode || p.prRandId) ?? '—';

  return (
    <Box>
      <Typography variant="h5" gutterBottom>پک‌ها</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>فیلتر بر اساس pr_rand_id (شخص) و وضعیت.</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <TextField size="small" label="pr_rand_id (شخص)" value={prRandIdFilter} onChange={(e) => setPrRandIdFilter(e.target.value)} sx={{ minWidth: 180 }} />
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={statusFilter} label="وضعیت" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">همه</MenuItem>
            <MenuItem value="1">فعال</MenuItem>
            <MenuItem value="0">غیرفعال</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>پک جدید</Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 1 }} />
      ) : list.length === 0 ? (
        <Typography color="text.secondary">پکی یافت نشد.</Typography>
      ) : (
        <>
          <DataGrid<Pack>
            columns={[
              { key: 'row', label: 'ردیف', render: (_, i) => (page - 1) * limit + i + 1 },
              { key: 'randId', label: 'rand_id', render: (p) => p.randId ?? '—', bold: true },
              { key: 'person', label: 'شخص', render: (p) => personLabel(p) },
              { key: 'path', label: 'path', render: (p) => (Array.isArray(p.path) ? p.path.join(', ') : '—') },
              { key: 'status', label: 'وضعیت', render: (p) => (p.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(p) => p.randId}
            onDetailClick={(p) => navigate(`/packs/${p.randId}`)}
            actions={(p) => (
              <>
                <ActionButton icon="open_in_new" label="جزئیات" onClick={() => navigate(`/packs/${p.randId}`)} />
                <ActionButton icon="edit" label="ویرایش" onClick={() => openEdit(p)} />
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
        <DialogTitle>{editing ? 'ویرایش پک' : 'پک جدید'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
          <TextField margin="dense" label="pr_rand_id (شخص)" value={formPrRandId} onChange={(e) => setFormPrRandId(e.target.value)} fullWidth />
          <TextField margin="dense" label="path (اولین عنصر)" value={formPath} onChange={(e) => setFormPath(e.target.value)} fullWidth />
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
