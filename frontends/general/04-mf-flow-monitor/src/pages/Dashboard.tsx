import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import {
  PlayCircle as InstancesIcon,
  Assignment as JobsIcon,
  HourglassTop as ActiveIcon,
  PendingActions as OpenJobsIcon,
  Domain as DomainIcon,
  AccountTree as FlowIcon,
  Analytics as AnalyticsIcon,
  Insights as InsightsIcon,
} from '@mui/icons-material'
import { monitorDashboardApi, type FlowMonitorDashboardData } from '../api'

type KpiCardProps = {
  title: string
  value: number
  icon: React.ReactNode
  color: string
}

function KpiCard({ title, value, icon, color }: KpiCardProps) {
  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 2,
        transition: 'all 0.2s',
        '&:hover': {
          borderColor: color,
          boxShadow: `0 6px 20px ${color}22`,
          transform: 'translateY(-2px)',
        },
      }}
    >
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: `${color}1a`,
              color,
            }}
          >
            {icon}
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary">
          {title}
        </Typography>
        <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
          {new Intl.NumberFormat('fa-IR').format(value)}
        </Typography>
      </CardContent>
    </Card>
  )
}

function toFaInstanceStatus(status: string): string {
  const s = String(status || '').toUpperCase()
  if (s === 'ACTIVE') return 'در حال اجرا'
  if (s === 'COMPLETED') return 'تکمیل‌شده'
  if (s === 'CANCELLED' || s === 'CANCELED') return 'لغوشده'
  if (s === 'SUSPENDED') return 'معلق'
  return 'نامشخص'
}

function toFaJobStatus(status: string): string {
  const s = String(status || '').toUpperCase()
  if (s === 'OPEN') return 'باز'
  if (s === 'IN_PROGRESS') return 'در حال انجام'
  if (s === 'COMPLETED' || s === 'DONE') return 'انجام‌شده'
  if (s === 'CANCELLED' || s === 'CANCELED') return 'لغوشده'
  return 'نامشخص'
}

function toFaRole(role: string): string {
  const r = String(role || '').toUpperCase()
  const map: Record<string, string> = {
    SCHOOL_MANAGER: 'مدیر مدرسه',
    SANJESH_REGION: 'کارشناس سنجش منطقه',
    SANJESH_PROVINCE: 'کارشناس سنجش استان',
    SANJESH_HQ: 'کارشناس سنجش ستاد',
    SECURITY: 'کارشناس حراست',
    ASSET_MANAGER: 'امین اموال',
    PERFORMANCE_EVAL: 'کارشناس ارزیابی عملکرد',
    REGION_TECH: 'کارشناس فناوری منطقه',
    REGION_HEAD: 'رئیس منطقه',
    USER: 'کاربر',
    SYSTEM: 'سیستم',
  }
  return map[r] || 'سایر نقش‌ها'
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<FlowMonitorDashboardData | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        setLoading(true)
        const res = await monitorDashboardApi.get()
        if (!cancelled) {
          setData(res.data)
          setError(null)
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message || 'خطا در دریافت داشبورد')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <Box sx={{ py: 8, textAlign: 'center' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (error || !data) {
    return <Alert severity="error">{error || 'داده‌ای برای داشبورد یافت نشد'}</Alert>
  }

  return (
    <Box dir="rtl" sx={{ textAlign: 'right' }}>
      <Paper
        variant="outlined"
        sx={{
          p: 2.5,
          mb: 3,
          borderRadius: 2,
          background: 'linear-gradient(135deg, rgba(139,92,246,0.10), rgba(59,130,246,0.06))',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AnalyticsIcon sx={{ color: '#7C3AED' }} />
          <Typography variant="h4" fontWeight={700}>
            داشبورد پایش گردش‌کار
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          نمای کلی از فرایندها و وظایف اجرا شده در کل سامانه
        </Typography>
      </Paper>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard title="کل فرایندها" value={data.kpis.totalInstances} icon={<InstancesIcon />} color="#10B981" />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard title="فرایندهای فعال" value={data.kpis.activeInstances} icon={<ActiveIcon />} color="#F59E0B" />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard title="کل وظایف" value={data.kpis.totalJobs} icon={<JobsIcon />} color="#3B82F6" />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard title="وظایف باز" value={data.kpis.openJobs} icon={<OpenJobsIcon />} color="#EC4899" />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard title="تعداد دامنه‌ها" value={data.kpis.domainsCount} icon={<DomainIcon />} color="#6366F1" />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard title="تعداد فلوها" value={data.kpis.flowsCount} icon={<FlowIcon />} color="#14B8A6" />
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <InsightsIcon fontSize="small" />
              وضعیت فرایندها
            </Typography>
            {data.instancesByStatus.map((x) => (
              <Box key={x.status} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                <Typography variant="body2">{toFaInstanceStatus(x.status)}</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {new Intl.NumberFormat('fa-IR').format(x.total)}
                </Typography>
              </Box>
            ))}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <InsightsIcon fontSize="small" />
              وضعیت وظایف
            </Typography>
            {data.jobsByStatus.map((x) => (
              <Box key={x.status} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                <Typography variant="body2">{toFaJobStatus(x.status)}</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {new Intl.NumberFormat('fa-IR').format(x.total)}
                </Typography>
              </Box>
            ))}
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              توزیع وظایف باز بر اساس نقش
            </Typography>
            <TableContainer>
              <Table
                size="small"
                sx={{
                  '& .MuiTableCell-root': { textAlign: 'right', direction: 'rtl' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>نقش</TableCell>
                    <TableCell>تعداد وظیفه باز</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.jobsByRole.slice(0, 10).map((row) => (
                    <TableRow key={row.assignedRole}>
                      <TableCell>{toFaRole(row.assignedRole)}</TableCell>
                      <TableCell>{new Intl.NumberFormat('fa-IR').format(row.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              توزیع دامنه‌ها
            </Typography>
            <TableContainer>
              <Table
                size="small"
                sx={{
                  '& .MuiTableCell-root': { textAlign: 'right', direction: 'rtl' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>دامنه</TableCell>
                    <TableCell>فرایند</TableCell>
                    <TableCell>وظیفه باز</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.byDomain.slice(0, 10).map((row) => (
                    <TableRow key={row.domain}>
                      <TableCell>{row.domain || 'سایر'}</TableCell>
                      <TableCell>{new Intl.NumberFormat('fa-IR').format(row.instancesCount)}</TableCell>
                      <TableCell>{new Intl.NumberFormat('fa-IR').format(row.openJobsCount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              فلوهای پرتکرار
            </Typography>
            <TableContainer>
              <Table
                size="small"
                sx={{
                  '& .MuiTableCell-root': { textAlign: 'right', direction: 'rtl' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>نام فلو</TableCell>
                    <TableCell>تعداد فرایند</TableCell>
                    <TableCell>وظیفه باز</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.byFlow.slice(0, 12).map((row) => (
                    <TableRow key={row.flowKey}>
                      <TableCell>{row.flowName || 'بدون نام'}</TableCell>
                      <TableCell>{new Intl.NumberFormat('fa-IR').format(row.instancesCount)}</TableCell>
                      <TableCell>{new Intl.NumberFormat('fa-IR').format(row.openJobsCount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              آخرین فرایندهای به‌روزشده
            </Typography>
            <TableContainer>
              <Table
                size="small"
                sx={{
                  '& .MuiTableCell-root': { textAlign: 'right', direction: 'rtl' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>شناسه</TableCell>
                    <TableCell>نام فلو</TableCell>
                    <TableCell>موضوع</TableCell>
                    <TableCell>گره جاری</TableCell>
                    <TableCell>وضعیت</TableCell>
                    <TableCell>آخرین بروزرسانی</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.recentInstances.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.id}</TableCell>
                      <TableCell>{row.flow_name || 'بدون نام'}</TableCell>
                      <TableCell>{row.subject_id}</TableCell>
                      <TableCell>{row.current_node}</TableCell>
                      <TableCell>{toFaInstanceStatus(row.status)}</TableCell>
                      <TableCell>{new Date(row.updated_at).toLocaleString('fa-IR')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  )
}
