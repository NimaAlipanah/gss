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
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import { baseEntityApi, type Organ, type OrganFinancial } from '../api/client';

export function OrganDetail() {
  const { organId } = useParams<{ organId: string }>();
  const navigate = useNavigate();
  const [organ, setOrgan] = useState<Organ | null>(null);
  const [financial, setFinancial] = useState<OrganFinancial[]>([]);
  const [loading, setLoading] = useState(true);
  const [financialDialogOpen, setFinancialDialogOpen] = useState(false);
  const [finKey, setFinKey] = useState('');
  const [finValue, setFinValue] = useState('');
  const [savingFin, setSavingFin] = useState(false);

  const loadOrgan = useCallback(() => {
    if (!organId) return;
    setLoading(true);
    baseEntityApi
      .getOrgan(organId)
      .then((r) => setOrgan(r.data))
      .catch(() => setOrgan(null))
      .finally(() => setLoading(false));
  }, [organId]);

  const loadFinancial = useCallback(() => {
    if (!organId) return;
    baseEntityApi.getOrganFinancial(organId).then((r) => setFinancial(r.data || [])).catch(() => setFinancial([]));
  }, [organId]);

  useEffect(() => {
    loadOrgan();
  }, [loadOrgan]);

  useEffect(() => {
    if (organId && organ) loadFinancial();
  }, [organId, organ, loadFinancial]);

  const openAddFinancial = () => {
    setFinKey('');
    setFinValue('');
    setFinancialDialogOpen(true);
  };

  const saveFinancial = async () => {
    if (!organId || !finKey.trim()) return;
    setSavingFin(true);
    try {
      await baseEntityApi.addOrganFinancial(organId, { key: finKey.trim(), value: finValue.trim() || null, status: 1 });
      setFinancialDialogOpen(false);
      loadFinancial();
    } finally {
      setSavingFin(false);
    }
  };

  const openHierarchy = () => {
    const basePath = organ?.path?.[0];
    if (basePath) {
      baseEntityApi.getOrganHierarchy({ parentPath: basePath }).then((r) => {
        const data = r.data;
        if (data?.items?.length) {
          alert(`سلسله‌مراتب (${data.type}): ${data.items.length} مورد. basePath: ${data.basePath}`);
        } else {
          alert('موردی در این سطح یافت نشد. می‌توانید پارامترهای userPath و userLevel را در API تنظیم کنید.');
        }
      }).catch(() => alert('خطا در دریافت سلسله‌مراتب'));
    } else {
      alert('سازمان فاقد path است.');
    }
  };

  if (loading) {
    return <Skeleton variant="rectangular" height={300} sx={{ borderRadius: 1 }} />;
  }
  if (!organ) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/organs')}>بازگشت به لیست سازمان‌ها</Button>
        <Typography color="text.secondary">سازمان یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/organs')} sx={{ mb: 2 }}>
        بازگشت به لیست سازمان‌ها
      </Button>
      <Typography variant="h5" gutterBottom>
        {organ.name ?? '—'}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        شناسه محلی: {organ.localId ?? '—'} · path: {Array.isArray(organ.path) ? organ.path.join(', ') : '—'}
      </Typography>

      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1 }}>اطلاعات سازمان</Typography>
          <Typography><strong>وضعیت:</strong> {organ.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          <Typography><strong>randId:</strong> {organ.randId}</Typography>
          {organ.metadata && (
            <Typography><strong>meta:</strong> <Box component="pre" sx={{ fontSize: '0.85rem', overflow: 'auto' }}>{JSON.stringify(organ.metadata)}</Box></Typography>
          )}
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle1" fontWeight="bold">دادهٔ مالی</Typography>
            <Button size="small" startIcon={<AddIcon />} onClick={openAddFinancial}>
              افزودن
            </Button>
          </Box>
          {financial.length === 0 ? (
            <Typography color="text.secondary">رکورد مالی ثبت نشده.</Typography>
          ) : (
            <Box component="ul" sx={{ m: 0, pl: 2 }}>
              {financial.map((f) => (
                <li key={f.rowId}>
                  <strong>{f.key}</strong>: {String(f.value)}
                </li>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      <Button startIcon={<AccountTreeIcon />} variant="outlined" onClick={openHierarchy}>
        سلسله‌مراتب (بر اساس path)
      </Button>

      <Dialog open={financialDialogOpen} onClose={() => !savingFin && setFinancialDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>افزودن رکورد مالی</DialogTitle>
        <DialogContent>
          <TextField margin="dense" label="key" value={finKey} onChange={(e) => setFinKey(e.target.value)} required fullWidth />
          <TextField margin="dense" label="value" value={finValue} onChange={(e) => setFinValue(e.target.value)} fullWidth />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFinancialDialogOpen(false)} disabled={savingFin}>انصراف</Button>
          <Button variant="contained" onClick={saveFinancial} disabled={savingFin || !finKey.trim()}>{savingFin ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
