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
import { baseEntityApi, type OrganClass } from '../api/client';

export function OrganClassDetail() {
  const { organClassId } = useParams<{ organClassId: string }>();
  const navigate = useNavigate();
  const [organClass, setOrganClass] = useState<OrganClass | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formPath, setFormPath] = useState('');
  const [formOrRandId, setFormOrRandId] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    if (!organClassId) return;
    setLoading(true);
    baseEntityApi
      .getOrganClass(organClassId)
      .then((r) => setOrganClass(r.data))
      .catch(() => setOrganClass(null))
      .finally(() => setLoading(false));
  }, [organClassId]);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = () => {
    if (!organClass) return;
    setFormName(organClass.name ?? '');
    setFormPath(Array.isArray(organClass.path) ? organClass.path[0] ?? '' : '');
    setFormOrRandId(organClass.orRandId ?? '');
    setFormStatus(organClass.status ?? 1);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!organClassId || !organClass) return;
    if (!formName.trim()) return;
    setSaving(true);
    try {
      await baseEntityApi.updateOrganClass(organClassId, {
        name: formName.trim(),
        path: formPath.trim() ? [formPath.trim()] : undefined,
        orRandId: formOrRandId.trim() || undefined,
        status: formStatus,
      });
      setDialogOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 1 }} />;
  if (!organClass) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/organ-classes')}>بازگشت</Button>
        <Typography color="text.secondary">طبقه یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/organ-classes')} sx={{ mb: 2 }}>بازگشت به لیست طبقات</Button>
      <Typography variant="h5" gutterBottom>{organClass.name ?? '—'}</Typography>
      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1" fontWeight="bold">اطلاعات طبقه</Typography>
            <Button size="small" startIcon={<EditIcon />} onClick={openEdit}>ویرایش</Button>
          </Box>
          <Typography><strong>path:</strong> {Array.isArray(organClass.path) ? organClass.path.join(', ') : '—'}</Typography>
          <Typography><strong>or_rand_id:</strong> {organClass.orRandId ?? '—'}</Typography>
          <Typography><strong>وضعیت:</strong> {organClass.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          {organClass.meta != null && (
            <Typography><strong>meta:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(organClass.meta)}</Box></Typography>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>ویرایش طبقه</DialogTitle>
        <DialogContent>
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
          <Button variant="contained" onClick={save} disabled={saving || !formName.trim()}>{saving ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
