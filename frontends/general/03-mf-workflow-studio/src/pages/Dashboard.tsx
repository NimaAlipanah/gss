import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { workflowHref } from '../utils/workflowBase'
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CardActionArea,
  Chip,
  CircularProgress,
  Alert,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Button,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  useTheme,
} from '@mui/material'
import {
  AccountTree as FlowIcon,
  Rule as RuleIcon,
  DynamicForm as FormIcon,
  PlayCircle as InstancesIcon,
  Assignment as TasksIcon,
  ExpandMore as ExpandMoreIcon,
  ArrowForward as ArrowForwardIcon,
  Code as CodeIcon,
  Verified as VerifiedIcon,
  Settings as SettingsIcon,
  Timeline as TimelineIcon,
  Functions as FunctionsIcon,
  Link as LinkIcon,
  Domain as DomainIcon,
} from '@mui/icons-material'
import { statsApi, DashboardStats } from '../api'

interface StatCardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  color: string
  breakdown?: Array<{ status: string; total: string }>
  onClick?: () => void
}

function StatCard({ title, value, icon, color, breakdown, onClick }: StatCardProps) {
  const cardContent = (
    <CardContent sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: `${color}15`,
            color: color,
          }}
        >
          {icon}
        </Box>
        {onClick && (
          <ArrowForwardIcon sx={{ color: 'text.disabled', fontSize: 20 }} />
        )}
      </Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        {value}
      </Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        {title}
      </Typography>
      {breakdown && breakdown.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 1 }}>
          {breakdown.map((item) => (
            <Chip
              key={item.status}
              size="small"
              label={`${item.status}: ${item.total}`}
              variant="outlined"
              sx={{ fontSize: '0.7rem' }}
            />
          ))}
        </Box>
      )}
    </CardContent>
  )

  return (
    <Card 
      elevation={0} 
      sx={{ 
        height: '100%',
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        transition: 'all 0.2s',
        '&:hover': onClick ? {
          borderColor: color,
          transform: 'translateY(-2px)',
          boxShadow: `0 4px 20px ${color}20`,
        } : {},
      }}
    >
      {onClick ? (
        <CardActionArea onClick={onClick} sx={{ height: '100%' }}>
          {cardContent}
        </CardActionArea>
      ) : (
        cardContent
      )}
    </Card>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const flowMonitorBase =
    (import.meta.env.VITE_FLOW_MONITOR_URL as string | undefined) ?? 'http://localhost:3023/flow-monitor/'
  const theme = useTheme()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true)
        const response = await statsApi.get()
        setStats(response.data)
        setError(null)
      } catch (err) {
        console.error('Error fetching stats:', err)
        setError('خطا در دریافت آمار. ممکن است سرویس flow-admin اجرا نشده باشد.')
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [])

  const getTotalFromBreakdown = (breakdown: Array<{ status: string; total: string }>) => {
    return breakdown.reduce((sum, item) => sum + parseInt(item.total), 0)
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          داشبورد گردش‌کار
        </Typography>
        <Typography variant="body1" color="text.secondary">
          مدیریت و نظارت بر فرایندها، فرم‌ها و قوانین سیستم
        </Typography>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="تعاریف فلو"
            value={stats ? getTotalFromBreakdown(stats.flows) : 0}
            icon={<FlowIcon />}
            color="#8B5CF6"
            breakdown={stats?.flows}
            onClick={() => navigate(workflowHref('specs/flows'))}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="قوانین"
            value={stats ? getTotalFromBreakdown(stats.rules) : 0}
            icon={<RuleIcon />}
            color="#3B82F6"
            breakdown={stats?.rules}
            onClick={() => navigate(workflowHref('specs/rules'))}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="فرم‌ها"
            value={stats ? getTotalFromBreakdown(stats.forms || []) : 0}
            icon={<FormIcon />}
            color="#EC4899"
            breakdown={stats?.forms}
            onClick={() => navigate(workflowHref('specs/forms'))}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="فرایندها"
            value={stats ? getTotalFromBreakdown(stats.instances) : 0}
            icon={<InstancesIcon />}
            color="#10B981"
            breakdown={stats?.instances}
            onClick={() => {
              const base = flowMonitorBase.replace(/\/+$/, '')
              window.location.href = `${base}/instances`
            }}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="وظایف"
            value={stats ? getTotalFromBreakdown(stats.tasks) : 0}
            icon={<TasksIcon />}
            color="#F59E0B"
            breakdown={stats?.tasks}
            onClick={() => navigate(workflowHref('tasks'))}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Quick Actions */}
        <Grid item xs={12} md={6}>
          <Paper 
            elevation={0} 
            sx={{ 
              p: 3,
              border: 1,
              borderColor: 'divider',
              borderRadius: 3,
              height: '100%',
            }}
          >
            <Typography variant="h6" fontWeight={600} gutterBottom>
              دسترسی سریع
            </Typography>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={6}>
                <Button
                  variant="contained"
                  fullWidth
                  startIcon={<DomainIcon />}
                  onClick={() => navigate(workflowHref('domains'))}
                  sx={{ 
                    py: 2, 
                    justifyContent: 'flex-start',
                    borderRadius: 2,
                  }}
                >
                  مدیریت دامین‌ها
                </Button>
              </Grid>
              <Grid item xs={6}>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<FlowIcon />}
                  onClick={() => navigate(workflowHref('specs/flows'))}
                  sx={{ 
                    py: 2, 
                    justifyContent: 'flex-start',
                    borderRadius: 2,
                  }}
                >
                  مدیریت فلوها
                </Button>
              </Grid>
              <Grid item xs={6}>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<FormIcon />}
                  onClick={() => navigate(workflowHref('specs/forms'))}
                  sx={{ 
                    py: 2, 
                    justifyContent: 'flex-start',
                    borderRadius: 2,
                  }}
                >
                  مدیریت فرم‌ها
                </Button>
              </Grid>
              <Grid item xs={6}>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<RuleIcon />}
                  onClick={() => navigate(workflowHref('specs/rules'))}
                  sx={{ 
                    py: 2, 
                    justifyContent: 'flex-start',
                    borderRadius: 2,
                  }}
                >
                  مدیریت قوانین
                </Button>
              </Grid>
              <Grid item xs={6}>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<TasksIcon />}
                  onClick={() => navigate(workflowHref('specs/tasks'))}
                  sx={{ 
                    py: 2, 
                    justifyContent: 'flex-start',
                    borderRadius: 2,
                  }}
                >
                  مدیریت تسک‌ها
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Features Overview */}
        <Grid item xs={12} md={6}>
          <Paper 
            elevation={0} 
            sx={{ 
              p: 3,
              border: 1,
              borderColor: 'divider',
              borderRadius: 3,
              height: '100%',
            }}
          >
            <Typography variant="h6" fontWeight={600} gutterBottom>
              قابلیت‌های فرم‌ساز
            </Typography>
            <List dense>
              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <VerifiedIcon color="success" fontSize="small" />
                </ListItemIcon>
                <ListItemText 
                  primary="اعتبارسنجی پیشرفته"
                  secondary="کد ملی، شماره کارت، شبا، موبایل، ایمیل و..."
                />
              </ListItem>
              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <TimelineIcon color="primary" fontSize="small" />
                </ListItemIcon>
                <ListItemText 
                  primary="وابستگی بین فیلدها"
                  secondary="نمایش/مخفی، فعال/غیرفعال، min/max داینامیک"
                />
              </ListItem>
              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <FunctionsIcon color="secondary" fontSize="small" />
                </ListItemIcon>
                <ListItemText 
                  primary="فرمول و محاسبات"
                  secondary="جمع، میانگین، فرمول سفارشی"
                />
              </ListItem>
              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <SettingsIcon color="info" fontSize="small" />
                </ListItemIcon>
                <ListItemText 
                  primary="انواع فیلد متنوع"
                  secondary="متن، عدد، انتخابی، چیپ، اسلایدر، سوئیچ و..."
                />
              </ListItem>
            </List>
          </Paper>
        </Grid>

        {/* Guide Accordion */}
        <Grid item xs={12}>
          <Paper 
            elevation={0} 
            sx={{ 
              border: 1,
              borderColor: 'divider',
              borderRadius: 3,
              overflow: 'hidden',
            }}
          >
            <Box sx={{ p: 3, pb: 2 }}>
              <Typography variant="h6" fontWeight={600}>
                راهنمای استفاده
              </Typography>
            </Box>

            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <DomainIcon color="secondary" fontSize="small" />
                  <Typography fontWeight={500}>پیش‌ثبت‌نام دانش‌آموز (یکپارچه با میکروفرانت)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  دامنهٔ Workflow: <code>pre-registration</code> — فلو فعال پایه اول:{' '}
                  <code>pre_registration.grade_01</code>؛ سه فلو نگهدارنده:{' '}
                  <code>grade_07</code>، <code>grade_10</code>، <code>mid_grade</code> (seed:{' '}
                  <code>databases/seed-workflow-student-pre-registration.sql</code>). فرم‌ها و گراف فلو را
                  همین‌جا ویرایش کنید؛ اپ <code>mf-student-pre-registration</code> فرم جاری را از{' '}
                  <code>flow-runtime</code> و مسیر تقریبی والد را از همان فلو منتشرشده می‌خواند (
                  <code>{'GET .../business/flows/{flowKey}/spec'}</code>).
                </Typography>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<DomainIcon />}
                  onClick={() => navigate(workflowHref('domains'))}
                >
                  مدیریت دامین‌ها
                </Button>
              </AccordionDetails>
            </Accordion>

            <Divider />

            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <FlowIcon color="primary" fontSize="small" />
                  <Typography fontWeight={500}>تعاریف فلو (Flow Specs)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  فلوها نمایش‌دهنده فرایندهای کسب‌وکار هستند که از نودهای مختلف تشکیل می‌شوند. هر فلو یک گراف جهت‌دار است که مسیر حرکت فرایند را مشخص می‌کند.
                </Typography>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>انواع نود:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2, mb: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.start</code>: نقطه شروع فرایند - هر فلو باید دقیقاً یک نود شروع داشته باشد
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.form</code>: نمایش فرم و دریافت ورودی کاربر - با <code>formKey</code> به فرم متصل می‌شود
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.rules</code>: اجرای قوانین کسب‌وکار - با <code>ruleKeys</code> به قوانین متصل می‌شود
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.router</code>: تصمیم‌گیری و مسیریابی - با <code>conditions</code> شرط‌های مسیریابی تعریف می‌شود
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.parallel</code>: اجرای موازی چند شاخه - چند وظیفه همزمان اجرا می‌شوند
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.compute</code>: محاسبات و پردازش داده
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>task.send</code>: ارسال نوتیفیکیشن یا پیام
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>task.end</code>: پایان فرایند - می‌تواند چندین نود پایان وجود داشته باشد
                  </Typography>
                </Box>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>نکات مهم:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    هر نود با <code>assignedRole</code> به یک نقش کاربری اختصاص می‌یابد
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>next</code> نود بعدی را مشخص می‌کند (برای مسیرهای ساده)
                  </Typography>
                  <Typography component="li" variant="body2">
                    فلوها دارای سه وضعیت هستند: پیش‌نویس (DRAFT)، منتشر شده (PUBLISHED)، آرشیو شده (ARCHIVED)
                  </Typography>
                </Box>
              </AccordionDetails>
            </Accordion>

            <Divider />

            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <FormIcon color="secondary" fontSize="small" />
                  <Typography fontWeight={500}>تعاریف فرم‌ها (Form Specs)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  فرم‌ها شامل بخش‌ها (sections) و فیلدهای مختلف با قابلیت‌های پیشرفته هستند. هر فرم یک ساختار JSON دارد که رندر UI و اعتبارسنجی را کنترل می‌کند.
                </Typography>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>انواع فیلد:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2, mb: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>text</code>: فیلد متنی ساده
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>number</code>: فیلد عددی با دکمه‌های +/- قابل تنظیم
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>select</code>: لیست کشویی با گزینه‌ها
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>radio</code>: انتخاب تکی از گزینه‌ها
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>checkbox</code>: چک‌باکس (بله/خیر)
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>switch</code>: سوئیچ روشن/خاموش
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>chips</code>: انتخاب چندتایی با چیپ
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>slider</code>: اسلایدر عددی
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>rating</code>: امتیازدهی ستاره‌ای
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>textarea</code>: متن چند خطی
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>equipment_table</code> / <code>table</code>: جدول با ستون‌های قابل تنظیم
                  </Typography>
                </Box>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>قوانین اعتبارسنجی:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2, mb: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>required</code>: الزامی بودن
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>email</code>: فرمت ایمیل معتبر
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>mobile</code>: شماره موبایل ایران (09...)
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>nationalCode</code>: کد ملی معتبر
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>bankCard</code>: شماره کارت بانکی 16 رقمی
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>shebaNumber</code>: شماره شبا
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>postalCode</code>: کد پستی 10 رقمی
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>pattern</code>: عبارت منظم سفارشی (regex)
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>min</code> / <code>max</code>: حداقل و حداکثر مقدار
                  </Typography>
                </Box>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>وابستگی بین فیلدها (Dependencies):</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>hidden</code>: مخفی کردن فیلد بر اساس شرط
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>enabled</code>: فعال/غیرفعال کردن فیلد
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>setValue</code>: تنظیم مقدار فیلد
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>max</code> / <code>min</code>: تغییر حد بالا/پایین (با <code>$fieldName</code> ارجاع به فیلد دیگر)
                  </Typography>
                  <Typography component="li" variant="body2">
                    اپراتورهای شرط: <code>eq</code>, <code>gt</code>, <code>gte</code>, <code>lt</code>, <code>lte</code>, <code>in</code>, <code>contains</code>, <code>empty</code>
                  </Typography>
                </Box>
              </AccordionDetails>
            </Accordion>

            <Divider />

            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <RuleIcon color="info" fontSize="small" />
                  <Typography fontWeight={500}>تعاریف قوانین (Rule Specs)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  قوانین کسب‌وکار برای اعتبارسنجی و تصمیم‌گیری استفاده می‌شوند. هر قانون مجموعه‌ای از شرط‌ها و پیام‌های خطا دارد.
                </Typography>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>ساختار قانون:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2, mb: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>type</code>: نوع قانون (validation, decision, computation)
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>conditions</code>: آرایه‌ای از شرط‌ها با <code>expression</code> و <code>errorMessage</code>
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>priority</code>: اولویت اجرای قانون
                  </Typography>
                </Box>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>اپراتورهای منطقی:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2, mb: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>and</code>: تمام شرط‌ها باید برقرار باشند
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>or</code>: حداقل یک شرط برقرار باشد
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>not</code>: نقیض شرط
                  </Typography>
                </Box>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>نکات:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    قوانین در نودهای <code>task.rules</code> با <code>ruleKeys</code> فراخوانی می‌شوند
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    می‌توان چند قانون را به صورت زنجیره‌ای اجرا کرد
                  </Typography>
                  <Typography component="li" variant="body2">
                    در صورت عدم برقراری شرط، پیام خطا به کاربر نمایش داده می‌شود
                  </Typography>
                </Box>
              </AccordionDetails>
            </Accordion>

            <Divider />

            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TasksIcon color="warning" fontSize="small" />
                  <Typography fontWeight={500}>تعاریف تسک‌ها (Task Specs)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  تسک‌ها تعریف رفتار هر نود در فلو را مشخص می‌کنند. هر تسک یک واحد کاری است که توسط یک نقش خاص انجام می‌شود.
                </Typography>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>پراپرتی‌های اصلی:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2, mb: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>formKey</code>: کلید فرمی که در این تسک نمایش داده می‌شود
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>formVersion</code>: ورژن خاص فرم (اختیاری - پیش‌فرض: آخرین منتشر شده)
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>assignedRole</code>: نقش کاربری مسئول انجام این تسک
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>ruleKeys</code>: آرایه کلیدهای قوانینی که باید اجرا شوند
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>decisions</code>: تصمیمات مجاز (مثلاً APPROVE, REJECT, RETURN)
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>conditions</code>: شرایط مسیریابی برای نودهای router
                  </Typography>
                </Box>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>نقش‌های رایج:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2 }}>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>SCHOOL_MANAGER</code>: مدیر مدرسه
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>SANJESH_REGION</code>: کارشناس سنجش منطقه
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>REGION_HEAD</code>: رئیس منطقه
                  </Typography>
                  <Typography component="li" variant="body2" sx={{ mb: 0.5 }}>
                    <code>SECURITY</code>: کارشناس حراست
                  </Typography>
                  <Typography component="li" variant="body2">
                    <code>system</code>: سیستم (برای تسک‌های خودکار)
                  </Typography>
                </Box>
              </AccordionDetails>
            </Accordion>

            <Divider />

            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CodeIcon color="success" fontSize="small" />
                  <Typography fontWeight={500}>ساختار JSON فرم (نمونه کامل)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  نمونه کامل ساختار JSON فرم آمار تجهیزات با بخش‌ها، فیلدها، اعتبارسنجی و وابستگی:
                </Typography>
                <Paper 
                  variant="outlined" 
                  sx={{ 
                    p: 2, 
                    bgcolor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.100',
                    borderRadius: 2,
                    overflow: 'auto',
                    direction: 'ltr',
                    textAlign: 'left',
                    maxHeight: 500,
                  }}
                >
                  <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.7rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "key": "exam_centers.hardware_form",
  "name": "فرم آمار تجهیزات مراکز آزمون",
  "description": "ثبت اطلاعات تجهیزات و امکانات مراکز آزمون",
  "sections": [
    {
      "id": "basic_info",
      "title": "اطلاعات پایه مرکز",
      "description": "اطلاعات عمومی مرکز آزمون",
      "collapsible": true,
      "defaultCollapsed": false,
      "columns": 2,
      "fields": [
        {
          "id": "centerName",
          "type": "text",
          "label": "نام مرکز",
          "required": true,
          "placeholder": "نام مرکز آزمون را وارد کنید",
          "validation": {
            "rules": [
              { "type": "required", "message": "نام مرکز الزامی است" },
              { "type": "minLength", "value": 3, "message": "حداقل ۳ کاراکتر" }
            ]
          }
        },
        {
          "id": "centerType",
          "type": "select",
          "label": "نوع مرکز",
          "required": true,
          "options": [
            { "value": "school", "label": "مدرسه" },
            { "value": "university", "label": "دانشگاه" },
            { "value": "training", "label": "مرکز آموزشی" }
          ]
        },
        {
          "id": "capacity",
          "type": "number",
          "label": "ظرفیت داوطلب",
          "min": 10,
          "max": 500,
          "step": 10,
          "showButtons": true,
          "validation": {
            "rules": [
              { "type": "required" },
              { "type": "min", "value": 10, "message": "حداقل ۱۰ نفر" },
              { "type": "max", "value": 500, "message": "حداکثر ۵۰۰ نفر" }
            ]
          }
        },
        {
          "id": "hasAC",
          "type": "switch",
          "label": "سیستم تهویه مطبوع",
          "defaultValue": false
        }
      ]
    },
    {
      "id": "equipment_stats",
      "title": "آمار تجهیزات",
      "subtitle": "حداکثر ۲۰۰ دستگاه",
      "description": "تعداد تجهیزات مورد نیاز و موجود",
      "type": "equipment_table",
      "tableColumns": [
        {
          "key": "label",
          "title": "تجهیز",
          "type": "label",
          "width": "40%"
        },
        {
          "key": "needed",
          "title": "نیاز",
          "type": "number",
          "width": "30%",
          "showButtons": true,
          "step": 1
        },
        {
          "key": "existing",
          "title": "موجود",
          "type": "number",
          "width": "30%",
          "showButtons": true,
          "step": 1
        }
      ],
      "fields": [
        {
          "id": "desktop_pc",
          "type": "equipment_row",
          "label": "رایانه رومیزی",
          "defaultValue": { "needed": 0, "existing": 0 },
          "dependencies": [
            {
              "when": { "field": "desktop_pc.needed", "operator": "eq", "value": 0 },
              "then": { "disabled": true, "setValue": { "existing": 0 } }
            },
            {
              "when": { "field": "desktop_pc.needed", "operator": "gt", "value": 0 },
              "then": { "enabled": true, "max": "$desktop_pc.needed" }
            }
          ]
        },
        {
          "id": "laptop",
          "type": "equipment_row",
          "label": "لپ‌تاپ",
          "defaultValue": { "needed": 0, "existing": 0 },
          "dependencies": [
            {
              "when": { "field": "laptop.needed", "operator": "gt", "value": 0 },
              "then": { "enabled": true, "max": "$laptop.needed" },
              "else": { "disabled": true, "setValue": { "existing": 0 } }
            }
          ]
        },
        {
          "id": "laser_printer",
          "type": "equipment_row",
          "label": "چاپگر لیزری",
          "defaultValue": { "needed": 0, "existing": 0 }
        },
        {
          "id": "scanner",
          "type": "equipment_row",
          "label": "اسکنر",
          "defaultValue": { "needed": 0, "existing": 0 }
        }
      ]
    },
    {
      "id": "security_section",
      "title": "امکانات امنیتی",
      "showWhen": {
        "operator": "and",
        "conditions": [
          { "field": "capacity", "operator": "gte", "value": 100 }
        ]
      },
      "fields": [
        {
          "id": "cctv_count",
          "type": "number",
          "label": "تعداد دوربین مداربسته",
          "min": 0,
          "showButtons": true
        },
        {
          "id": "metal_detector",
          "type": "checkbox",
          "label": "دارای راکت موبایل‌یاب"
        }
      ]
    }
  ],
  "settings": {
    "validateOnChange": false,
    "validateOnBlur": true,
    "showRequiredIndicator": true,
    "requiredIndicator": "*",
    "dir": "rtl",
    "size": "medium"
  }
}`}</pre>
                </Paper>
                <Box sx={{ mt: 2, display: 'flex', gap: 2 }}>
                  <Button 
                    variant="contained"
                    size="small" 
                    onClick={() => navigate(workflowHref('specs/forms'))}
                    endIcon={<ArrowForwardIcon />}
                  >
                    رفتن به فرم‌ساز
                  </Button>
                  <Button 
                    variant="outlined"
                    size="small" 
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify({
                        key: "exam_centers.hardware_form",
                        name: "فرم آمار تجهیزات مراکز آزمون",
                        sections: []
                      }, null, 2));
                    }}
                  >
                    کپی نمونه خام
                  </Button>
                </Box>
              </AccordionDetails>
            </Accordion>

            {/* Dependencies Guide */}
            <Accordion elevation={0} sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <LinkIcon color="warning" fontSize="small" />
                  <Typography fontWeight={500}>راهنمای وابستگی‌ها و شروط (Dependencies)</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" paragraph>
                  با وابستگی‌ها می‌توانید رفتار فیلدها را بر اساس مقادیر فیلدهای دیگر کنترل کنید:
                </Typography>

                {/* Condition Operators */}
                <Typography variant="subtitle2" fontWeight={600} gutterBottom sx={{ mt: 2 }}>
                  عملگرهای شرط (Condition Operators):
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                  <Grid container spacing={1}>
                    {[
                      { op: 'eq', symbol: '=', desc: 'برابر باشد با', example: '{ "field": "status", "operator": "eq", "value": "active" }' },
                      { op: 'neq', symbol: '≠', desc: 'برابر نباشد با', example: '{ "field": "type", "operator": "neq", "value": "draft" }' },
                      { op: 'gt', symbol: '>', desc: 'بزرگتر باشد از', example: '{ "field": "quantity", "operator": "gt", "value": 10 }' },
                      { op: 'gte', symbol: '≥', desc: 'بزرگتر یا مساوی', example: '{ "field": "age", "operator": "gte", "value": 18 }' },
                      { op: 'lt', symbol: '<', desc: 'کوچکتر باشد از', example: '{ "field": "price", "operator": "lt", "value": 1000 }' },
                      { op: 'lte', symbol: '≤', desc: 'کوچکتر یا مساوی', example: '{ "field": "count", "operator": "lte", "value": 100 }' },
                      { op: 'empty', symbol: '∅', desc: 'خالی باشد', example: '{ "field": "email", "operator": "empty" }' },
                      { op: 'notEmpty', symbol: '≠∅', desc: 'خالی نباشد', example: '{ "field": "phone", "operator": "notEmpty" }' },
                      { op: 'in', symbol: '∈', desc: 'یکی از موارد باشد', example: '{ "field": "role", "operator": "in", "value": ["admin", "manager"] }' },
                      { op: 'nin', symbol: '∉', desc: 'هیچکدام نباشد', example: '{ "field": "status", "operator": "nin", "value": ["rejected", "cancelled"] }' },
                      { op: 'contains', symbol: '⊃', desc: 'شامل باشد', example: '{ "field": "name", "operator": "contains", "value": "تهران" }' },
                      { op: 'startsWith', symbol: '^', desc: 'شروع شود با', example: '{ "field": "code", "operator": "startsWith", "value": "IR" }' },
                      { op: 'endsWith', symbol: '$', desc: 'پایان یابد با', example: '{ "field": "file", "operator": "endsWith", "value": ".pdf" }' },
                      { op: 'matches', symbol: '~', desc: 'مطابقت با الگو (Regex)', example: '{ "field": "email", "operator": "matches", "value": "^[a-z]+@.+$" }' },
                      { op: 'between', symbol: '⟨⟩', desc: 'بین دو مقدار', example: '{ "field": "score", "operator": "between", "value": [60, 100] }' },
                    ].map((item) => (
                      <Grid item xs={12} sm={6} md={4} key={item.op}>
                        <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1 }}>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>
                            {item.symbol} {item.op}
                          </Typography>
                          <Typography variant="caption" display="block" color="text.secondary">
                            {item.desc}
                          </Typography>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </Paper>

                {/* Logical Operators */}
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  عملگرهای منطقی (ترکیب شروط):
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50' }}>
                  <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.7rem', direction: 'ltr', textAlign: 'left' }}>{`// AND: همه شروط باید برقرار باشند
{
  "operator": "and",
  "conditions": [
    { "field": "age", "operator": "gte", "value": 18 },
    { "field": "hasLicense", "operator": "eq", "value": true }
  ]
}

// OR: حداقل یک شرط باید برقرار باشد
{
  "operator": "or",
  "conditions": [
    { "field": "role", "operator": "eq", "value": "admin" },
    { "field": "role", "operator": "eq", "value": "manager" }
  ]
}

// NOT: هیچکدام از شروط نباید برقرار باشند
{
  "operator": "not",
  "conditions": [
    { "field": "status", "operator": "eq", "value": "blocked" }
  ]
}

// ترکیب تو در تو
{
  "operator": "and",
  "conditions": [
    { "field": "isActive", "operator": "eq", "value": true },
    {
      "operator": "or",
      "conditions": [
        { "field": "level", "operator": "gte", "value": 5 },
        { "field": "isPremium", "operator": "eq", "value": true }
      ]
    }
  ]
}`}</pre>
                </Paper>

                {/* Effects */}
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  اثرات (Effects) - چه اتفاقی بیفتد:
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                  <Typography variant="body2" gutterBottom fontWeight={500}>نمایش و وضعیت:</Typography>
                  <Box sx={{ pl: 2, mb: 2 }}>
                    <Typography variant="caption" component="div" sx={{ fontFamily: 'monospace' }}>
                      • <code>visible: true/false</code> - نمایش یا مخفی کردن فیلد<br/>
                      • <code>enabled: true/false</code> - فعال یا غیرفعال کردن<br/>
                      • <code>required: true/false</code> - الزامی کردن فیلد
                    </Typography>
                  </Box>

                  <Typography variant="body2" gutterBottom fontWeight={500}>تغییر مقدار:</Typography>
                  <Box sx={{ pl: 2, mb: 2 }}>
                    <Typography variant="caption" component="div" sx={{ fontFamily: 'monospace' }}>
                      • <code>setValue: "مقدار"</code> - تنظیم مقدار ثابت<br/>
                      • <code>setValue: "$otherField"</code> - کپی از فیلد دیگر (با $ شروع شود)<br/>
                      • <code>setValue: "$price * 1.09"</code> - محاسبه با فرمول<br/>
                      • <code>copyValueFrom: "fieldId"</code> - کپی مقدار فیلد دیگر<br/>
                      • <code>clearValue: true</code> - پاک کردن مقدار
                    </Typography>
                  </Box>

                  <Typography variant="body2" gutterBottom fontWeight={500}>محدودیت‌ها (برای فیلدهای عددی):</Typography>
                  <Box sx={{ pl: 2, mb: 2 }}>
                    <Typography variant="caption" component="div" sx={{ fontFamily: 'monospace' }}>
                      • <code>min: 10</code> یا <code>min: "$minField"</code> - حداقل مقدار<br/>
                      • <code>max: 100</code> یا <code>max: "$maxField"</code> - حداکثر مقدار<br/>
                      • <code>step: 5</code> - گام افزایش/کاهش
                    </Typography>
                  </Box>

                  <Typography variant="body2" gutterBottom fontWeight={500}>گزینه‌ها (برای select/radio):</Typography>
                  <Box sx={{ pl: 2, mb: 2 }}>
                    <Typography variant="caption" component="div" sx={{ fontFamily: 'monospace' }}>
                      • <code>options: [{`{value, label}`}]</code> - تغییر کامل گزینه‌ها<br/>
                      • <code>filterOptions: {`{sourceField, mapping}`}</code> - فیلتر بر اساس فیلد دیگر
                    </Typography>
                  </Box>

                  <Typography variant="body2" gutterBottom fontWeight={500}>ظاهر:</Typography>
                  <Box sx={{ pl: 2, mb: 2 }}>
                    <Typography variant="caption" component="div" sx={{ fontFamily: 'monospace' }}>
                      • <code>label: "برچسب جدید"</code> - تغییر برچسب<br/>
                      • <code>placeholder: "متن راهنما"</code> - تغییر placeholder<br/>
                      • <code>helperText: "توضیح کمکی"</code> - تغییر متن کمکی
                    </Typography>
                  </Box>

                  <Typography variant="body2" gutterBottom fontWeight={500}>محاسبه (Compute):</Typography>
                  <Box sx={{ pl: 2 }}>
                    <Typography variant="caption" component="div" sx={{ fontFamily: 'monospace' }}>
                      • <code>computeValue: {`{formula: "sum", fields: ["a", "b"]}`}</code><br/>
                      • فرمول‌ها: <code>sum</code> (مجموع), <code>average</code> (میانگین), <code>min</code>, <code>max</code>, <code>count</code> (تعداد غیرخالی), <code>concat</code> (ترکیب متنی)
                    </Typography>
                  </Box>
                </Paper>

                {/* Full Example */}
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  نمونه‌های کامل:
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, bgcolor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50', maxHeight: 400, overflow: 'auto' }}>
                  <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.7rem', direction: 'ltr', textAlign: 'left' }}>{`// نمونه ۱: نمایش فیلد بر اساس انتخاب
{
  "id": "companyName",
  "type": "text",
  "label": "نام شرکت",
  "dependencies": [
    {
      "when": { "field": "personType", "operator": "eq", "value": "legal" },
      "then": { "visible": true, "required": true },
      "else": { "visible": false, "clearValue": true }
    }
  ]
}

// نمونه ۲: محدود کردن max بر اساس فیلد دیگر
{
  "id": "existing",
  "type": "number",
  "label": "موجود",
  "dependencies": [
    {
      "when": { "field": "needed", "operator": "gt", "value": 0 },
      "then": { 
        "enabled": true, 
        "max": "$needed",
        "helperText": "حداکثر به اندازه نیاز"
      },
      "else": { 
        "enabled": false, 
        "setValue": 0 
      }
    }
  ]
}

// نمونه ۳: محاسبه قیمت نهایی
{
  "id": "totalPrice",
  "type": "number",
  "label": "قیمت نهایی",
  "readonly": true,
  "dependencies": [
    {
      "when": { "field": "quantity", "operator": "gt", "value": 0 },
      "then": {
        "computeValue": {
          "formula": "custom",
          "fields": ["quantity", "unitPrice", "discount"]
        },
        "setValue": "$quantity * $unitPrice * (1 - $discount / 100)"
      }
    }
  ]
}

// نمونه ۴: فیلتر گزینه‌ها بر اساس انتخاب دیگر
{
  "id": "city",
  "type": "select",
  "label": "شهر",
  "options": [
    { "value": "tehran", "label": "تهران" },
    { "value": "mashhad", "label": "مشهد" },
    { "value": "isfahan", "label": "اصفهان" },
    { "value": "shiraz", "label": "شیراز" },
    { "value": "tabriz", "label": "تبریز" }
  ],
  "dependencies": [
    {
      "when": { "field": "province", "operator": "notEmpty" },
      "then": {
        "filterOptions": {
          "sourceField": "province",
          "mapping": {
            "tehran_province": ["tehran"],
            "khorasan": ["mashhad"],
            "isfahan_province": ["isfahan"],
            "fars": ["shiraz"],
            "east_azarbaijan": ["tabriz"]
          }
        }
      }
    }
  ]
}

// نمونه ۵: شروط ترکیبی پیچیده
{
  "id": "specialDiscount",
  "type": "number",
  "label": "تخفیف ویژه",
  "dependencies": [
    {
      "when": {
        "operator": "and",
        "conditions": [
          { "field": "membershipLevel", "operator": "in", "value": ["gold", "platinum"] },
          {
            "operator": "or",
            "conditions": [
              { "field": "totalPurchases", "operator": "gte", "value": 10000000 },
              { "field": "yearsAsMember", "operator": "gte", "value": 5 }
            ]
          }
        ]
      },
      "then": {
        "visible": true,
        "min": 10,
        "max": 30,
        "helperText": "تخفیف ویژه مشتریان وفادار"
      },
      "else": {
        "visible": false
      },
      "priority": 10,
      "description": "تخفیف برای اعضای طلایی/پلاتینیوم با خرید بالا یا عضویت طولانی"
    }
  ]
}`}</pre>
                </Paper>
              </AccordionDetails>
            </Accordion>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  )
}
