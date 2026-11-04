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
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import { DataGrid, ActionButton } from '@integrated-systems/shared-ui';
import { baseEntityApi, type Unit, type UnitBranch } from '../api/client';

export function UnitDetail() {
  const { unitId } = useParams<{ unitId: string }>();
  const navigate = useNavigate();
  const [unit, setUnit] = useState<Unit | null>(null);
  const [branches, setBranches] = useState<UnitBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [branchDialogOpen, setBranchDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<UnitBranch | null>(null);
  const [formStatus, setFormStatus] = useState(1);
  const [formPrRandId, setFormPrRandId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<UnitBranch | null>(null);

  const loadUnit = useCallback(() => {
    if (!unitId) return;
    setLoading(true);
    baseEntityApi
      .getUnit(unitId)
      .then((r) => setUnit(r.data))
      .catch(() => setUnit(null))
      .finally(() => setLoading(false));
  }, [unitId]);

  const loadBranches = useCallback(() => {
    if (!unitId) return;
    baseEntityApi.getUnitBranches(unitId).then((r) => setBranches(r.data || [])).catch(() => setBranches([]));
  }, [unitId]);

  useEffect(() => {
    loadUnit();
  }, [loadUnit]);

  useEffect(() => {
    if (unitId && unit) loadBranches();
  }, [unitId, unit, loadBranches]);

  const openAddBranch = () => {
    setEditingBranch(null);
    setFormStatus(1);
    setFormPrRandId('');
    setError(null);
    setBranchDialogOpen(true);
  };

  const openEditBranch = (b: UnitBranch) => {
    setEditingBranch(b);
    setFormStatus(b.status ?? 1);
    setFormPrRandId(b.prRandId ?? '');
    setError(null);
    setBranchDialogOpen(true);
  };

  const handleSaveBranch = async () => {
    if (!unitId) return;
    setSaving(true);
    setError(null);
    try {
      if (editingBranch) {
        await baseEntityApi.updateUnitBranch(unitId, editingBranch.randId, {
          prRandId: formPrRandId.trim() || undefined,
          status: formStatus,
        });
      } else {
        await baseEntityApi.addUnitBranch(unitId, {
          pr_rand_id: formPrRandId.trim() || undefined,
          status: formStatus,
        });
      }
      setBranchDialogOpen(false);
      loadBranches();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBranch = async (b: UnitBranch) => {
    if (!unitId) return;
    setSaving(true);
    try {
      await baseEntityApi.deleteUnitBranch(unitId, b.randId);
      setDeleteConfirm(null);
      loadBranches();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در حذف');
    } finally {
      setSaving(false);
    }
  };

  const personLabel = unit
    ? ([unit.personFirstName, unit.personLastName].filter(Boolean).join(' ') || unit.personNationalCode) ?? '—'
    : '—';

  if (loading) {
    return <Skeleton variant="rectangular" height={300} sx={{ borderRadius: 1 }} />;
  }
  if (!unit) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/units')}>بازگشت</Button>
        <Typography color="text.secondary">واحد یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/units')} sx={{ mb: 2 }}>
        بازگشت به لیست واحدها
      </Button>
      <Typography variant="h5" gutterBottom>واحد {unit.randId}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        شخص: {personLabel} · pr_rand_id: {unit.prRandId ?? '—'}
      </Typography>

      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1 }}>اطلاعات واحد</Typography>
          <Typography><strong>وضعیت:</strong> {unit.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          <Typography><strong>path:</strong> {Array.isArray(unit.path) ? unit.path.join(', ') : '—'}</Typography>
          {unit.content != null && Object.keys(unit.content as object).length > 0 && (
            <Typography><strong>content:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(unit.content)}</Box></Typography>
          )}
          {unit.meta != null && <Typography><strong>meta:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(unit.meta)}</Box></Typography>}
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle1" fontWeight="bold">شاخه‌ها</Typography>
            <Button size="small" startIcon={<AddIcon />} onClick={openAddBranch}>افزودن شاخه</Button>
          </Box>
          {branches.length === 0 ? (
            <Typography color="text.secondary">شاخه‌ای ثبت نشده.</Typography>
          ) : (
            <DataGrid<UnitBranch>
              columns={[
                { key: 'randId', label: 'rand_id', render: (b) => b.randId ?? '—', bold: true },
                { key: 'prRandId', label: 'pr_rand_id', render: (b) => b.prRandId ?? '—' },
                { key: 'status', label: 'وضعیت', render: (b) => (b.status === 1 ? 'فعال' : 'غیرفعال') },
              ]}
              data={branches}
              keyExtractor={(b) => b.randId}
              actions={(b) => (
                <>
                  <ActionButton icon="edit" label="ویرایش" onClick={() => openEditBranch(b)} />
                  <ActionButton icon="delete" label="حذف" onClick={() => setDeleteConfirm(b)} />
                </>
              )}
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={branchDialogOpen} onClose={() => !saving && setBranchDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingBranch ? 'ویرایش شاخه' : 'افزودن شاخه'}</DialogTitle>
        <DialogContent>
          {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}
          <TextField margin="dense" label="pr_rand_id" value={formPrRandId} onChange={(e) => setFormPrRandId(e.target.value)} fullWidth />
          <Box sx={{ mt: 1 }}>
            <Typography component="label" sx={{ fontSize: '0.875rem' }}>وضعیت</Typography>
            <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
              <Button size="small" variant={formStatus === 1 ? 'contained' : 'outlined'} onClick={() => setFormStatus(1)}>فعال</Button>
              <Button size="small" variant={formStatus === 0 ? 'contained' : 'outlined'} onClick={() => setFormStatus(0)}>غیرفعال</Button>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBranchDialogOpen(false)} disabled={saving}>انصراف</Button>
          <Button variant="contained" onClick={handleSaveBranch} disabled={saving}>{saving ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteConfirm} onClose={() => !saving && setDeleteConfirm(null)}>
        <DialogTitle>حذف شاخه</DialogTitle>
        <DialogContent>
          <Typography>آیا از حذف شاخه {deleteConfirm?.randId} اطمینان دارید؟</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)} disabled={saving}>انصراف</Button>
          <Button color="error" variant="contained" onClick={() => deleteConfirm && handleDeleteBranch(deleteConfirm)} disabled={saving}>
            {saving ? 'در حال حذف...' : 'حذف'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
