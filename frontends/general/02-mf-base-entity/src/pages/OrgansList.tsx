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
import { baseEntityApi, type Organ } from '../api/client';

export function OrgansList() {
  const navigate = useNavigate();
  const [list, setList] = useState<Organ[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [pathFilter, setPathFilter] = useState('');
  const [pathLevelFilter, setPathLevelFilter] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Organ | null>(null);
  const [formName, setFormName] = useState('');
  const [formPath, setFormPath] = useState('');
  const [formLocalId, setFormLocalId] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchList = useCallback(() => {
    setLoading(true);
    baseEntityApi
      .getOrgans({
        page,
        limit,
        search: search.trim() || undefined,
        status: statusFilter !== '' ? statusFilter : undefined,
        path: pathFilter.trim() || undefined,
        path_level: pathLevelFilter !== '' ? pathLevelFilter : undefined,
      })
      .then((r) => {
        setList(r.data || []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, search, statusFilter, pathFilter, pathLevelFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setFormPath('');
    setFormLocalId('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (o: Organ) => {
    setEditing(o);
    setFormName(o.name ?? '');
    setFormPath(Array.isArray(o.path) ? o.path[0] ?? '' : '');
    setFormLocalId(o.localId ?? '');
    setFormStatus(o.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      setError('نام سازمان الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const pathArr = formPath.trim() ? [formPath.trim()] : undefined;
      if (editing) {
        await baseEntityApi.updateOrgan(editing.randId, {
          name: formName.trim(),
          path: pathArr,
          local_id: formLocalId.trim() || undefined,
          status: formStatus,
        });
      } else {
        await baseEntityApi.createOrgan({
          name: formName.trim(),
          path: pathArr,
          local_id: formLocalId.trim() || undefined,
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
      <Typography variant="h5" gutterBottom>
        سازمان‌ها
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        فیلتر بر اساس path، سطح (path_level) و جستجوی نام.
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <TextField size="small" label="جستجوی نام" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 180 }} />
        <TextField size="small" label="پیشوند path" value={pathFilter} onChange={(e) => setPathFilter(e.target.value)} sx={{ minWidth: 140 }} />
        <TextField size="small" type="number" label="سطح path" value={pathLevelFilter} onChange={(e) => setPathLevelFilter(e.target.value)} placeholder="خالی=همه" sx={{ width: 100 }} />
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={statusFilter} label="وضعیت" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">همه</MenuItem>
            <MenuItem value="1">فعال</MenuItem>
            <MenuItem value="0">غیرفعال</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
          سازمان جدید
        </Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={320} sx={{ borderRadius: 1 }} />
      ) : list.length === 0 ? (
        <Typography color="text.secondary">سازمانی یافت نشد.</Typography>
      ) : (
        <>
          <DataGrid<Organ>
            columns={[
              { key: 'row', label: 'ردیف', render: (_, i) => (page - 1) * limit + i + 1 },
              { key: 'name', label: 'نام', render: (o) => o.name ?? '—', bold: true },
              { key: 'localId', label: 'شناسه محلی', render: (o) => o.localId ?? '—' },
              { key: 'path', label: 'path', render: (o) => (Array.isArray(o.path) ? o.path.join(', ') : '—') },
              { key: 'status', label: 'وضعیت', render: (o) => (o.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(o) => o.randId}
            onDetailClick={(o) => navigate(`/organs/${o.randId}`)}
            actions={(o) => (
              <>
                <ActionButton icon="open_in_new" label="جزئیات" onClick={() => navigate(`/organs/${o.randId}`)} />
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
        <DialogTitle>{editing ? 'ویرایش سازمان' : 'سازمان جدید'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
          <TextField margin="dense" label="نام" value={formName} onChange={(e) => setFormName(e.target.value)} required fullWidth />
          <TextField margin="dense" label="path (اولین عنصر)" value={formPath} onChange={(e) => setFormPath(e.target.value)} fullWidth />
          <TextField margin="dense" label="شناسه محلی" value={formLocalId} onChange={(e) => setFormLocalId(e.target.value)} fullWidth />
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
