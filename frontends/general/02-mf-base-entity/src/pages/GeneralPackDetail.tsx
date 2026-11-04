import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardContent, Skeleton, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { baseEntityApi, type GeneralPack } from '../api/client';

export function GeneralPackDetail() {
  const { generalPackId } = useParams<{ generalPackId: string }>();
  const navigate = useNavigate();
  const [pack, setPack] = useState<GeneralPack | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!generalPackId) return;
    setLoading(true);
    baseEntityApi
      .getGeneralPack(generalPackId)
      .then((r) => setPack(r.data))
      .catch(() => setPack(null))
      .finally(() => setLoading(false));
  }, [generalPackId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 1 }} />;
  if (!pack) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/general-packs')}>بازگشت</Button>
        <Typography color="text.secondary">پک عمومی یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/general-packs')} sx={{ mb: 2 }}>بازگشت به لیست پک عمومی</Button>
      <Typography variant="h5" gutterBottom>پک عمومی {pack.randId}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>pr_rand_id: {pack.prRandId ?? '—'}</Typography>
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
