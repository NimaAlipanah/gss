import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardContent, Skeleton, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { baseEntityApi, type Pack } from '../api/client';

export function PackDetail() {
  const { packId } = useParams<{ packId: string }>();
  const navigate = useNavigate();
  const [pack, setPack] = useState<Pack | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!packId) return;
    setLoading(true);
    baseEntityApi
      .getPack(packId)
      .then((r) => setPack(r.data))
      .catch(() => setPack(null))
      .finally(() => setLoading(false));
  }, [packId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 1 }} />;
  if (!pack) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/packs')}>بازگشت</Button>
        <Typography color="text.secondary">پک یافت نشد.</Typography>
      </Box>
    );
  }

  const personLabel = ([pack.personFirstName, pack.personLastName].filter(Boolean).join(' ') || pack.personNationalCode) ?? '—';

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/packs')} sx={{ mb: 2 }}>بازگشت به لیست پک‌ها</Button>
      <Typography variant="h5" gutterBottom>پک {pack.randId}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>شخص: {personLabel} · pr_rand_id: {pack.prRandId ?? '—'}</Typography>
      <Card variant="outlined">
        <CardContent>
          <Typography><strong>وضعیت:</strong> {pack.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          <Typography><strong>path:</strong> {Array.isArray(pack.path) ? pack.path.join(', ') : '—'}</Typography>
          {pack.meta != null && <Typography><strong>meta:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(pack.meta)}</Box></Typography>}
        </CardContent>
      </Card>
    </Box>
  );
}
