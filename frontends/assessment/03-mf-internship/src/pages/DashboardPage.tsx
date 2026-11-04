import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../../utils/internshipModuleAccess';
import { useAuth } from '../context/AuthContext';
import { listKartabl, listMyCases, type TimingPermissionCase } from '../api/internship';

function StatCard({
  label,
  value,
  color = 'text.primary',
  onClick,
}: {
  label: string;
  value: number | string;
  color?: string;
  onClick?: () => void;
}) {
  const content = (
    <CardContent>
      <Typography variant="subtitle2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" fontWeight={800} sx={{ color }}>
        {value}
      </Typography>
    </CardContent>
  );
  return <Card>{onClick ? <CardActionArea onClick={onClick}>{content}</CardActionArea> : content}</Card>;
}

function ManagerDashboard() {
  const navigate = useNavigate();
  const { canWrite } = useInternshipModuleAccess();
  const canEditPermits = canWrite('timing_permission');
  const { data, isLoading } = useQuery({ queryKey: ['internship', 'my-cases'], queryFn: listMyCases });
  const cases = data ?? [];
  const stats = useMemo(() => {
    const by = (s: string) => cases.filter((c: TimingPermissionCase) => c.status === s).length;
    return {
      total: cases.length,
      draft: by('draft'),
      inProgress: by('in_progress') + by('submitted'),
      approved: by('approved'),
      rejected: by('rejected'),
    };
  }, [cases]);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h6" fontWeight={700}>
          فرآیند کسب مجوز زمان‌بندی
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/timing-permission/create')}
          disabled={!canEditPermits}
          title={!canEditPermits ? MODULE_ACCESS_READ_ONLY_MESSAGE_FA : undefined}
        >
          ایجاد پرونده
        </Button>
      </Stack>
      <Grid container spacing={2}>
        <Grid item xs={6} md={3}>
          <StatCard label="کل پرونده‌ها" value={stats.total} onClick={() => navigate('/timing-permission')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="پیش‌نویس" value={stats.draft} color="warning.main" onClick={() => navigate('/timing-permission')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="در حال بررسی" value={stats.inProgress} color="info.main" onClick={() => navigate('/timing-permission')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="تایید نهایی" value={stats.approved} color="success.main" onClick={() => navigate('/timing-permission')} />
        </Grid>
      </Grid>
    </>
  );
}

function ExpertDashboard() {
  const navigate = useNavigate();
  const { activeRole } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['internship', 'kartabl', activeRole ?? ''],
    queryFn: listKartabl,
  });
  const cases = data ?? [];
  const pendingItems = useMemo(
    () => cases.reduce((sum: number, c: TimingPermissionCase) => sum + (c.items?.length ?? 0), 0),
    [cases],
  );

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
        کارتابل بررسی مجوز
      </Typography>
      <Grid container spacing={2}>
        <Grid item xs={6} md={4}>
          <StatCard label="پرونده‌های در کارتابل" value={cases.length} color="info.main" onClick={() => navigate('/kartabl')} />
        </Grid>
        <Grid item xs={6} md={4}>
          <StatCard label="مجوزهای در انتظار بررسی" value={pendingItems} color="warning.main" onClick={() => navigate('/kartabl')} />
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardActionArea onClick={() => navigate('/kartabl')} sx={{ height: '100%' }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <FactCheckOutlinedIcon color="primary" />
                <Typography fontWeight={700}>ورود به کارتابل بررسی</Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        </Grid>
      </Grid>
    </>
  );
}

export function DashboardPage() {
  const { user, activeRole, activeRoleKey, getRoleDisplayLabel } = useAuth();
  const roleKey = activeRoleKey || 'manager';
  const isExpert = ['region_expert', 'province_expert', 'hq'].includes(roleKey);

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} gutterBottom>
        داشبورد
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        خوش آمدید{user?.displayName ? ` ${user.displayName}` : ''}
        {activeRole ? ` — ${getRoleDisplayLabel(activeRole)}` : ''}
      </Typography>

      {isExpert ? <ExpertDashboard /> : <ManagerDashboard />}
    </Box>
  );
}
