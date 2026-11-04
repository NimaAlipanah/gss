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
import { baseEntityApi, type Profile } from '../api/client';

export function ProfileDetail() {
  const { profileId } = useParams<{ profileId: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [formPrRandId, setFormPrRandId] = useState('');
  const [formOrRandId, setFormOrRandId] = useState('');
  const [formBranch, setFormBranch] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    if (!profileId) return;
    setLoading(true);
    baseEntityApi
      .getProfile(profileId)
      .then((r) => setProfile(r.data))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [profileId]);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = () => {
    if (!profile) return;
    setFormPrRandId(profile.prRandId ?? '');
    setFormOrRandId(profile.orRandId ?? '');
    setFormBranch(profile.branch ?? '');
    setFormStatus(profile.status ?? 1);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!profileId || !profile) return;
    if (!formPrRandId.trim() || !formOrRandId.trim() || !formBranch.trim()) return;
    setSaving(true);
    try {
      await baseEntityApi.updateProfile(profileId, {
        pr_rand_id: formPrRandId.trim(),
        or_rand_id: formOrRandId.trim(),
        branch: formBranch.trim(),
        status: formStatus,
      });
      setDialogOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!profileId) return;
    setDeleting(true);
    try {
      await baseEntityApi.deleteProfile(profileId);
      setDeleteConfirmOpen(false);
      navigate('/profiles');
    } catch {
      // keep dialog open
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 1 }} />;
  if (!profile) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/profiles')}>بازگشت</Button>
        <Typography color="text.secondary">پروفایل یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/profiles')} sx={{ mb: 2 }}>بازگشت به لیست پروفایل‌ها</Button>
      <Typography variant="h5" gutterBottom>پروفایل شخص–ارگان</Typography>
      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1" fontWeight="bold">اطلاعات پروفایل</Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" startIcon={<EditIcon />} onClick={openEdit}>ویرایش</Button>
              <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => setDeleteConfirmOpen(true)}>حذف</Button>
            </Box>
          </Box>
          <Typography><strong>شخص (pr_rand_id):</strong> {profile.prRandId ?? '—'}</Typography>
          <Typography><strong>سازمان (or_rand_id):</strong> {profile.orRandId ?? '—'}</Typography>
          <Typography><strong>branch:</strong> {profile.branch ?? '—'}</Typography>
          <Typography><strong>وضعیت:</strong> {profile.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          {profile.orPath != null && profile.orPath.length > 0 && (
            <Typography><strong>or_path:</strong> {profile.orPath.join(', ')}</Typography>
          )}
          {profile.meta != null && Object.keys(profile.meta).length > 0 && (
            <Typography><strong>meta:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(profile.meta)}</Box></Typography>
          )}
          {profile.createdAt && (
            <Typography variant="body2" color="text.secondary"><strong>ایجاد:</strong> {profile.createdAt}</Typography>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>ویرایش پروفایل</DialogTitle>
        <DialogContent>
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
          <Button variant="contained" onClick={save} disabled={saving || !formPrRandId.trim() || !formOrRandId.trim() || !formBranch.trim()}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteConfirmOpen} onClose={() => !deleting && setDeleteConfirmOpen(false)}>
        <DialogTitle>تأیید حذف</DialogTitle>
        <DialogContent>
          <Typography>آیا از حذف این پروفایل اطمینان دارید؟</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>انصراف</Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={deleting}>{deleting ? 'در حال حذف...' : 'حذف'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
