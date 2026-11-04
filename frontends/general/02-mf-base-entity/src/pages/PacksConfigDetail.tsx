import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardContent, Skeleton, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { baseEntityApi, type PacksConfig } from '../api/client';

export function PacksConfigDetail() {
  const { configId } = useParams<{ configId: string }>();
  const navigate = useNavigate();
  const [config, setConfig] = useState<PacksConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!configId) return;
    setLoading(true);
    baseEntityApi
      .getPacksConfigOne(configId)
      .then((r) => setConfig(r.data))
      .catch(() => setConfig(null))
      .finally(() => setLoading(false));
  }, [configId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 1 }} />;
  if (!config) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/packs-config')}>بازگشت</Button>
        <Typography color="text.secondary">پیکربندی یافت نشد.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/packs-config')} sx={{ mb: 2 }}>بازگشت به لیست پیکربندی</Button>
      <Typography variant="h5" gutterBottom>پیکربندی پک {config.randId}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>pack: {Array.isArray(config.pack) ? config.pack.join(', ') : '—'}</Typography>
      <Card variant="outlined">
        <CardContent>
          <Typography><strong>وضعیت:</strong> {config.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          <Typography><strong>تاریخ شروع:</strong> {config.startDate ? new Date(config.startDate).toLocaleString('fa-IR') : '—'}</Typography>
          <Typography><strong>تاریخ پایان:</strong> {config.endDate ? new Date(config.endDate).toLocaleString('fa-IR') : '—'}</Typography>
          {config.config != null && <Typography><strong>config:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(config.config)}</Box></Typography>}
          {config.report != null && Object.keys(config.report as object).length > 0 && <Typography><strong>report:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(config.report)}</Box></Typography>}
          {config.cartable != null && Object.keys(config.cartable as object).length > 0 && <Typography><strong>cartable:</strong> <Box component="pre" sx={{ fontSize: '0.85rem' }}>{JSON.stringify(config.cartable)}</Box></Typography>}
        </CardContent>
      </Card>
    </Box>
  );
}
