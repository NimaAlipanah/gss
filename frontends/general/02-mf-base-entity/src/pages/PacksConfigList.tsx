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
import { baseEntityApi, type PacksConfig } from '../api/client';

export function PacksConfigList() {
  const navigate = useNavigate();
  const [list, setList] = useState<PacksConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [packRandIdFilter, setPackRandIdFilter] = useState('');
  const [startDateFrom, setStartDateFrom] = useState('');
  const [startDateTo, setStartDateTo] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PacksConfig | null>(null);
  const [formPackRandId, setFormPackRandId] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchList = useCallback(() => {
    setLoading(true);
    baseEntityApi
      .getPacksConfig({
        page,
        limit,
        status: statusFilter !== '' ? statusFilter : undefined,
        pack_rand_id: packRandIdFilter.trim() || undefined,
        start_date_from: startDateFrom.trim() || undefined,
        start_date_to: startDateTo.trim() || undefined,
      })
      .then((r) => {
        setList(r.data || []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, statusFilter, packRandIdFilter, startDateFrom, startDateTo]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setFormPackRandId('');
    setFormStartDate('');
    setFormEndDate('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (c: PacksConfig) => {
    setEditing(c);
    setFormPackRandId(Array.isArray(c.pack) ? c.pack[0] ?? '' : '');
    setFormStartDate(c.startDate ? c.startDate.slice(0, 16) : '');
    setFormEndDate(c.endDate ? c.endDate.slice(0, 16) : '');
    setFormStatus(c.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const packArr = formPackRandId.trim() ? [formPackRandId.trim()] : [];
      const startDate = formStartDate.trim() || undefined;
      const endDate = formEndDate.trim() || undefined;
      const startIso = startDate ? new Date(formStartDate).toISOString() : undefined;
      const endIso = endDate ? new Date(formEndDate).toISOString() : undefined;
      if (editing) {
        await baseEntityApi.updatePacksConfig(editing.randId, {
          pack: packArr,
          startDate: startIso,
          endDate: endIso,
          status: formStatus,
        });
      } else {
        await baseEntityApi.createPacksConfig({
          pack: packArr,
          start_date: startIso,
          end_date: endIso,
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
      <Typography variant="h5" gutterBottom>پیکربندی پک</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>فیلتر بر اساس پک، وضعیت و بازهٔ تاریخ شروع.</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <TextField size="small" label="pack_rand_id" value={packRandIdFilter} onChange={(e) => setPackRandIdFilter(e.target.value)} sx={{ minWidth: 160 }} />
        <DateField size="small" calendar="shamsi" label="از تاریخ" value={startDateFrom} onChange={setStartDateFrom} />
        <DateField size="small" calendar="shamsi" label="تا تاریخ" value={startDateTo} onChange={setStartDateTo} />
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={statusFilter} label="وضعیت" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">همه</MenuItem>
            <MenuItem value="1">فعال</MenuItem>
            <MenuItem value="0">غیرفعال</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>پیکربندی جدید</Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 1 }} />
      ) : list.length === 0 ? (
        <Typography color="text.secondary">پیکربندی یافت نشد.</Typography>
      ) : (
        <>
          <DataGrid<PacksConfig>
            columns={[
              { key: 'row', label: 'ردیف', render: (_, i) => (page - 1) * limit + i + 1 },
              { key: 'randId', label: 'rand_id', render: (c) => c.randId ?? '—', bold: true },
              { key: 'pack', label: 'pack', render: (c) => (Array.isArray(c.pack) ? c.pack.join(', ') : '—') },
              { key: 'startDate', label: 'شروع', render: (c) => c.startDate ? new Date(c.startDate).toLocaleString('fa-IR') : '—' },
              { key: 'endDate', label: 'پایان', render: (c) => c.endDate ? new Date(c.endDate).toLocaleString('fa-IR') : '—' },
              { key: 'status', label: 'وضعیت', render: (c) => (c.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(c) => c.randId}
            onDetailClick={(c) => navigate(`/packs-config/${c.randId}`)}
            actions={(c) => (
              <>
                <ActionButton icon="open_in_new" label="جزئیات" onClick={() => navigate(`/packs-config/${c.randId}`)} />
                <ActionButton icon="edit" label="ویرایش" onClick={() => openEdit(c)} />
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
        <DialogTitle>{editing ? 'ویرایش پیکربندی پک' : 'پیکربندی پک جدید'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
          <TextField margin="dense" label="pack (rand_id پک)" value={formPackRandId} onChange={(e) => setFormPackRandId(e.target.value)} fullWidth />
          <TextField margin="dense" type="datetime-local" label="تاریخ شروع" value={formStartDate} onChange={(e) => setFormStartDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
          <TextField margin="dense" type="datetime-local" label="تاریخ پایان" value={formEndDate} onChange={(e) => setFormEndDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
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
