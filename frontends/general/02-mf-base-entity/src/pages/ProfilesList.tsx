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
import { baseEntityApi, type Profile } from '../api/client';
import { usePersonDisplayNames } from '../hooks/usePersonDisplayNames';

export function ProfilesList() {
  const navigate = useNavigate();
  const [list, setList] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [prRandIdFilter, setPrRandIdFilter] = useState('');
  const [orRandIdFilter, setOrRandIdFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [formPrRandId, setFormPrRandId] = useState('');
  const [formOrRandId, setFormOrRandId] = useState('');
  const [formBranch, setFormBranch] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const personRandIds = list.map((p) => p.prRandId).filter(Boolean);
  const displayNames = usePersonDisplayNames(personRandIds);

  const fetchList = useCallback(() => {
    setLoading(true);
    baseEntityApi
      .getProfiles({
        page,
        limit,
        status: statusFilter !== '' ? parseInt(statusFilter, 10) : undefined,
        pr_rand_id: prRandIdFilter.trim() || undefined,
        or_rand_id: orRandIdFilter.trim() || undefined,
        branch: branchFilter.trim() || undefined,
      })
      .then((r) => {
        setList(r.data ?? []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, statusFilter, prRandIdFilter, orRandIdFilter, branchFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setFormPrRandId('');
    setFormOrRandId('');
    setFormBranch('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (p: Profile) => {
    setEditing(p);
    setFormPrRandId(p.prRandId ?? '');
    setFormOrRandId(p.orRandId ?? '');
    setFormBranch(p.branch ?? '');
    setFormStatus(p.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formPrRandId.trim() || !formOrRandId.trim() || !formBranch.trim()) {
      setError('شخص، سازمان و branch الزامی هستند.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await baseEntityApi.updateProfile(String(editing.rowId), {
          pr_rand_id: formPrRandId.trim(),
          or_rand_id: formOrRandId.trim(),
          branch: formBranch.trim(),
          status: formStatus,
        });
      } else {
        await baseEntityApi.createProfile({
          pr_rand_id: formPrRandId.trim(),
          or_rand_id: formOrRandId.trim(),
          branch: formBranch.trim(),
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
      <Typography variant="h5" gutterBottom>پروفایل‌های شخص–ارگان</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        لیست و CRUD پروفایل (ارتباط شخص با سازمان و branch).
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <TextField size="small" label="pr_rand_id" value={prRandIdFilter} onChange={(e) => setPrRandIdFilter(e.target.value)} sx={{ minWidth: 140 }} />
        <TextField size="small" label="or_rand_id" value={orRandIdFilter} onChange={(e) => setOrRandIdFilter(e.target.value)} sx={{ minWidth: 140 }} />
        <TextField size="small" label="branch" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} sx={{ minWidth: 120 }} />
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={statusFilter} label="وضعیت" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">همه</MenuItem>
            <MenuItem value="1">فعال</MenuItem>
            <MenuItem value="0">غیرفعال</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>پروفایل جدید</Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 1 }} />
      ) : list.length === 0 ? (
        <Typography color="text.secondary">پروفایلی یافت نشد.</Typography>
      ) : (
        <>
          <DataGrid<Profile>
            columns={[
              { key: 'row', label: 'ردیف', render: (_: unknown, i: number) => (page - 1) * limit + i + 1 },
              { key: 'person', label: 'شخص', render: (p: Profile) => displayNames.get(p.prRandId) ?? p.prRandId },
              { key: 'organ', label: 'سازمان', render: (p: Profile) => p.organName ?? (p.orRandId ? `(${p.orRandId})` : '—') },
              { key: 'branch', label: 'branch', render: (p: Profile) => p.branch ?? '—' },
              { key: 'status', label: 'وضعیت', render: (p: Profile) => (p.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(p: Profile) => String(p.rowId)}
            onDetailClick={(p: Profile) => navigate(`/profiles/${p.rowId}`)}
            actions={(p: Profile) => (
              <>
                <ActionButton icon="open_in_new" label="جزئیات" onClick={() => navigate(`/profiles/${p.rowId}`)} />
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
        <DialogTitle>{editing ? 'ویرایش پروفایل' : 'پروفایل جدید'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
          <TextField margin="dense" label="pr_rand_id (شخص)" value={formPrRandId} onChange={(e) => setFormPrRandId(e.target.value)} required fullWidth />
          <TextField margin="dense" label="or_rand_id (سازمان)" value={formOrRandId} onChange={(e) => setFormOrRandId(e.target.value)} required fullWidth />
          <TextField margin="dense" label="branch" value={formBranch} onChange={(e) => setFormBranch(e.target.value)} required fullWidth />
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
          <Button variant="contained" onClick={handleSave} disabled={saving || !formPrRandId.trim() || !formOrRandId.trim() || !formBranch.trim()}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
