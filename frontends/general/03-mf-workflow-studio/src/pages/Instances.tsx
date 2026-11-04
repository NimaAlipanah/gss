import React, { useState, useEffect } from 'react'
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  TextField,
  InputAdornment,
  CircularProgress,
  Alert,
  TablePagination,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Tooltip,
  Card,
  CardContent,
  Grid,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Link,
} from '@mui/material'
import {
  Search as SearchIcon,
  Visibility as ViewIcon,
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  Timeline as TimelineIcon,
  School as SchoolIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  HourglassEmpty as PendingIcon,
  ArrowForward as ArrowIcon,
  OpenInNew as OpenInNewIcon,
  Assignment as TaskIcon,
  Person as PersonIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { workflowHref } from '../utils/workflowBase'
import { FilledFormView, type FormSpec as SharedFormSpec } from '@medu/shared-ui'
import { instancesApi, FlowInstance, flowSpecsApi, FlowSpec, domainsApi, Domain, formSpecsApi, type FormSpec as ApiFormSpec } from '../api'

interface ExtendedFlowInstance extends FlowInstance {
  flow_name?: string
  current_node?: string
}

const NODE_NAMES: Record<string, string> = {
  start: 'شروع',
  check_period: 'بررسی دوره',
  check_access: 'بررسی دسترسی',
  load_form: 'بارگذاری فرم',
  validate_form: 'اعتبارسنجی فرم',
  submit_form: 'ثبت فرم',
  route_after_submit: 'مسیریابی',
  pending_sanjesh_review: 'در انتظار بررسی سنجش',
  route_sanjesh_decision: 'تصمیم سنجش',
  tech_review: 'در انتظار بررسی فناوری',
  route_tech_decision: 'تصمیم فناوری',
  parallel_reviews: 'بررسی موازی واحدها',
  security_review: 'بررسی حراست',
  asset_review: 'بررسی امین اموال',
  performance_review: 'بررسی ارزیابی عملکرد',
  'exam_centers.tech_review_form': 'بررسی فناوری',
  aggregate_reviews: 'جمع‌بندی بررسی‌ها',
  route_aggregate_result: 'نتیجه جمع‌بندی',
  approved_by_units: 'تأیید واحدها',
  pending_region_head: 'در انتظار رئیس منطقه',
  route_region_head_decision: 'تصمیم رئیس',
  approved_final: 'تأیید نهایی',
  activate_center: 'فعال‌سازی مرکز',
  activated: 'فعال شده',
  needs_correction: 'نیاز به اصلاح',
  rejected: 'رد شده',
}

const SUBJECT_TYPE_NAMES: Record<string, string> = {
  school: 'مدرسه',
  user: 'کاربر',
  request: 'درخواست',
  document: 'سند',
}

const ROLE_NAMES: Record<string, string> = {
  SCHOOL_MANAGER: 'مدیر مدرسه',
  SANJESH_REGION: 'کارشناس سنجش منطقه',
  SANJESH_PROVINCE: 'کارشناس سنجش استان',
  SANJESH_HQ: 'کارشناس سنجش ستاد',
  SECURITY: 'کارشناس حراست',
  ASSET_MANAGER: 'امین اموال',
  PERFORMANCE_EVAL: 'کارشناس ارزیابی عملکرد',
  REGION_TECH: 'کارشناس فناوری منطقه',
  REGION_HEAD: 'رئیس منطقه',
  system: 'سیستم',
}

const ACTION_NAMES: Record<string, string> = {
  START: 'شروع فرایند',
  CREATE: 'ایجاد',
  SUBMIT: 'ارسال',
  APPROVE: 'تأیید',
  SANJESH_APPROVE: 'تأیید سنجش',
  SANJESH_RETURN: 'برگشت توسط سنجش',
  TECH_APPROVE: 'تأیید فناوری',
  TECH_RETURN: 'برگشت توسط فناوری',
  SECURITY_APPROVE: 'تأیید حراست',
  SECURITY_REJECT: 'رد حراست',
  ASSET_APPROVE: 'تأیید امین اموال',
  ASSET_REJECT: 'رد امین اموال',
  PERFORMANCE_APPROVE: 'تأیید ارزیابی',
  PERFORMANCE_REJECT: 'رد ارزیابی',
  HEAD_APPROVE: 'تأیید رئیس منطقه',
  HEAD_REJECT: 'رد رئیس منطقه',
  AUTO_ADVANCE: 'پیشرفت خودکار',
  CANCEL: 'لغو',
}

export default function Instances() {
  const navigate = useNavigate()
  const [instances, setInstances] = useState<ExtendedFlowInstance[]>([])
  const [flows, setFlows] = useState<FlowSpec[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [total, setTotal] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterFlow, setFilterFlow] = useState<string>('')
  const [filterStatus, setFilterStatus] = useState<string>('')
  const [filterDomain, setFilterDomain] = useState<string>('')
  const [filterSubjectType, setFilterSubjectType] = useState<string>('')
  const [filterSubjectId, setFilterSubjectId] = useState<string>('')
  const [domains, setDomains] = useState<Domain[]>([])
  const [selectedInstance, setSelectedInstance] = useState<ExtendedFlowInstance | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [formSpecForDetail, setFormSpecForDetail] = useState<SharedFormSpec | null>(null)
  const [formSpecDetailLoading, setFormSpecDetailLoading] = useState(false)

  // Helper function to get subject display name
  const getSubjectDisplayName = (instance: ExtendedFlowInstance): string => {
    const ctx = instance.runtime_context as Record<string, unknown>
    const formData = ctx?.formData as Record<string, unknown>
    if (formData) {
      const name = formData.orgUnitName || formData.schoolName || instance.subject_id
      return String(name || instance.subject_id)
    }
    return instance.subject_id
  }

  // Get unique subjects for filter dropdown
  const uniqueSubjects = instances.reduce((acc, instance) => {
    if (instance.subject_id && !acc.find(s => s.id === instance.subject_id)) {
      acc.push({
        id: instance.subject_id,
        name: getSubjectDisplayName(instance),
      });
    }
    return acc;
  }, [] as Array<{ id: string; name: string }>);

  const fetchFlows = async () => {
    try {
      const response = await flowSpecsApi.list({ status: 'PUBLISHED', limit: 100 })
      setFlows(response.data.items)
    } catch (err) {
      console.error('Error fetching flows:', err)
    }
  }

  const fetchDomains = async () => {
    try {
      const response = await domainsApi.list()
      setDomains(response.data.items ?? [])
    } catch (err) {
      console.error('Error fetching domains:', err)
    }
  }

  const fetchInstances = async () => {
    try {
      setLoading(true)
      const params: { page: number; limit: number; flowKey?: string; status?: string; domain?: string } = {
        page: page + 1,
        limit: rowsPerPage,
      }
      if (filterFlow) params.flowKey = filterFlow
      if (filterStatus) params.status = filterStatus
      if (filterDomain) params.domain = filterDomain

      const response = await instancesApi.list(params)
      setInstances(response.data.items as ExtendedFlowInstance[])
      setTotal(response.data.pagination.total)
      setError(null)
    } catch (err) {
      console.error('Error fetching instances:', err)
      setError('خطا در دریافت لیست فرایندها')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFlows()
    fetchDomains()
  }, [])

  useEffect(() => {
    fetchInstances()
  }, [page, rowsPerPage, filterFlow, filterStatus, filterDomain])

  // Fetch form spec for detail dialog when instance has formData
  useEffect(() => {
    if (!detailOpen || !selectedInstance) {
      setFormSpecForDetail(null)
      return
    }
    const formData = (selectedInstance.runtime_context as Record<string, unknown>)?.formData
    const flowKey = selectedInstance.flow_key
    if (!formData || !flowKey) {
      setFormSpecForDetail(null)
      return
    }
    setFormSpecDetailLoading(true)
    formSpecsApi
      .getByKey(flowKey)
      .then((res) => {
        const r: ApiFormSpec = res.data
        setFormSpecForDetail({
          key: r.key,
          name: r.name ?? r.spec?.name ?? flowKey,
          description: r.description ?? r.spec?.description,
          sections: (r.spec?.sections ?? []) as SharedFormSpec['sections'],
          settings: r.spec?.settings,
        })
      })
      .catch(() => setFormSpecForDetail(null))
      .finally(() => setFormSpecDetailLoading(false))
  }, [detailOpen, selectedInstance])

  const handleCancel = async (id: string) => {
    if (!confirm('آیا از لغو این فرایند اطمینان دارید؟')) return
    try {
      await instancesApi.cancel(id, { reason: 'لغو توسط مدیر' })
      fetchInstances()
    } catch (err) {
      console.error('Error canceling instance:', err)
    }
  }

  const handleViewDetail = async (instance: ExtendedFlowInstance) => {
    try {
      const response = await instancesApi.get(instance.id)
      setSelectedInstance(response.data as ExtendedFlowInstance)
      setDetailOpen(true)
    } catch (err) {
      console.error('Error fetching instance details:', err)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'primary'
      case 'COMPLETED':
        return 'success'
      case 'CANCELED':
        return 'error'
      default:
        return 'default'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'در حال انجام'
      case 'COMPLETED':
        return 'تکمیل شده'
      case 'CANCELED':
        return 'لغو شده'
      default:
        return status
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return <PendingIcon fontSize="small" />
      case 'COMPLETED':
        return <CheckCircleIcon fontSize="small" />
      case 'CANCELED':
        return <ErrorIcon fontSize="small" />
      default:
        return null
    }
  }

  const getNodeName = (node: string) => {
    return NODE_NAMES[node] || node
  }

  const getSubjectTypeName = (type: string) => {
    return SUBJECT_TYPE_NAMES[type] || type
  }

  const getRoleName = (role: string) => {
    return ROLE_NAMES[role] || role
  }

  const getActionName = (action: string) => {
    return ACTION_NAMES[action] || action
  }

  const filteredInstances = instances.filter((i) => {
    const matchesSearch = !searchTerm || (
      i.flow_key.includes(searchTerm) ||
      i.subject_id.includes(searchTerm) ||
      (i.current_node || i.current_state || '').includes(searchTerm) ||
      (i.flow_name || '').includes(searchTerm) ||
      getSubjectDisplayName(i).toString().includes(searchTerm)
    )
    const matchesSubjectType = !filterSubjectType || i.subject_type === filterSubjectType
    const matchesSubjectId = !filterSubjectId || i.subject_id === filterSubjectId
    return matchesSearch && matchesSubjectType && matchesSubjectId
  })

  const renderParallelReviewsStatus = (runtimeContext: Record<string, unknown>) => {
    const reviews = runtimeContext?.parallelReviews as Record<string, { status: string }> | undefined
    if (!reviews) return null

    const statuses = [
      { key: 'security', label: 'حراست', status: reviews.security?.status },
      { key: 'asset', label: 'امین اموال', status: reviews.asset?.status },
      { key: 'performance', label: 'ارزیابی', status: reviews.performance?.status },
    ]

    return (
      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
        {statuses.map((s) => (
          <Chip
            key={s.key}
            label={s.label}
            size="small"
            variant="outlined"
            color={
              s.status === 'APPROVED' ? 'success' :
              s.status === 'REJECTED' ? 'error' :
              s.status === 'PENDING' ? 'warning' : 'default'
            }
            sx={{ fontSize: '0.65rem', height: 20 }}
          />
        ))}
      </Box>
    )
  }

  interface ParallelReview {
    status?: string
    reviewedBy?: string
    [key: string]: unknown
  }

  function ReviewUnitsBlock({ runtimeContext }: { runtimeContext: Record<string, unknown> | undefined }): React.ReactNode {
    const ctx = runtimeContext ?? {}
    const sanjesh = ctx.sanjeshReview as ParallelReview | undefined
    const tech = ctx.techReview as ParallelReview | undefined
    const parallel = ctx.parallelReviews as Record<string, ParallelReview> | undefined
    const hasAny = sanjesh || tech || (parallel && Object.keys(parallel).length > 0)
    if (!hasAny) return null
    const reviewChip = (status: string | undefined) =>
      status === 'APPROVED' ? 'تأیید شده' : status === 'REJECTED' || status === 'RETURNED' ? 'رد شده' : 'در انتظار'
    const reviewColor = (status: string | undefined): 'success' | 'error' | 'warning' =>
      status === 'APPROVED' ? 'success' : status === 'REJECTED' || status === 'RETURNED' ? 'error' : 'warning'
    return (
      <>
        <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonIcon fontSize="small" />
          وضعیت بررسی واحدها
        </Typography>
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {sanjesh != null && (
            <Grid item xs={12} sm={2} key="sanjesh">
              <Card variant="outlined">
                <CardContent sx={{ textAlign: 'center' }}>
                  <Typography variant="caption" color="text.secondary">سنجش</Typography>
                  <Box sx={{ mt: 1 }}>
                    <Chip label={reviewChip(sanjesh.status as string | undefined)} color={reviewColor(sanjesh.status as string | undefined)} size="small" />
                  </Box>
                  {sanjesh.reviewedBy != null && <Typography variant="caption" display="block" sx={{ mt: 1 }}>{String(sanjesh.reviewedBy)}</Typography>}
                </CardContent>
              </Card>
            </Grid>
          )}
          {tech != null && (
            <Grid item xs={12} sm={2} key="tech">
              <Card variant="outlined">
                <CardContent sx={{ textAlign: 'center' }}>
                  <Typography variant="caption" color="text.secondary">فناوری</Typography>
                  <Box sx={{ mt: 1 }}>
                    <Chip label={reviewChip(tech.status as string | undefined)} color={reviewColor(tech.status as string | undefined)} size="small" />
                  </Box>
                  {tech.reviewedBy != null && <Typography variant="caption" display="block" sx={{ mt: 1 }}>{String(tech.reviewedBy)}</Typography>}
                </CardContent>
              </Card>
            </Grid>
          )}
          {['security', 'asset', 'performance'].map((key) => {
            const review: ParallelReview = parallel?.[key] || {}
            const labels: Record<string, string> = { security: 'حراست', asset: 'امین اموال', performance: 'ارزیابی عملکرد' }
            return (
              <Grid item xs={12} sm={sanjesh || tech ? 2 : 4} key={key}>
                <Card variant="outlined">
                  <CardContent sx={{ textAlign: 'center' }}>
                    <Typography variant="caption" color="text.secondary">{labels[key]}</Typography>
                    <Box sx={{ mt: 1 }}>
                      <Chip
                        label={review.status === 'APPROVED' ? 'تأیید شده' : review.status === 'REJECTED' ? 'رد شده' : 'در انتظار'}
                        color={review.status === 'APPROVED' ? 'success' : review.status === 'REJECTED' ? 'error' : 'warning'}
                        size="small"
                      />
                    </Box>
                    {review.reviewedBy != null && <Typography variant="caption" display="block" sx={{ mt: 1 }}>{String(review.reviewedBy)}</Typography>}
                  </CardContent>
                </Card>
              </Grid>
            )
          })}
        </Grid>
      </>
    )
  }

  return (
    <Box>
      {/* Admin Warning Banner */}
      <Alert 
        severity="info" 
        icon={<AdminIcon />}
        sx={{ 
          mb: 3, 
          bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(33, 150, 243, 0.1)' : 'rgba(33, 150, 243, 0.08)',
          border: 1,
          borderColor: 'info.main',
        }}
      >
        <Typography variant="body2" fontWeight={500}>
          این بخش فقط برای <strong>ادمین سیستم</strong> و اهداف <strong>مانیتورینگ/دیباگ</strong> است.
        </Typography>
        <Typography variant="caption" color="text.secondary">
          برای مدیریت فرایندهای بیزینسی، به پنل مربوط به هر سرویس (مثلاً مراکز آزمون) مراجعه کنید.
        </Typography>
      </Alert>

      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            همه فرایندها
          </Typography>
          <Typography variant="body1" color="text.secondary">
            نمای کلی همه فرایندهای سیستم - برای مانیتورینگ و عیب‌یابی
          </Typography>
        </Box>
        <IconButton onClick={fetchInstances} disabled={loading} title="بروزرسانی">
          <RefreshIcon />
        </IconButton>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={4}>
          <Card variant="outlined">
            <CardContent sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="h4" color="primary.main" fontWeight={700}>
                {instances.filter(i => i.status === 'ACTIVE').length}
              </Typography>
              <Typography variant="body2" color="text.secondary">در حال انجام</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card variant="outlined">
            <CardContent sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="h4" color="success.main" fontWeight={700}>
                {instances.filter(i => i.status === 'COMPLETED').length}
              </Typography>
              <Typography variant="body2" color="text.secondary">تکمیل شده</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card variant="outlined">
            <CardContent sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="h4" color="error.main" fontWeight={700}>
                {instances.filter(i => i.status === 'CANCELED').length}
              </Typography>
              <Typography variant="body2" color="text.secondary">لغو شده</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {total === 0 && !loading && !error && (
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography fontWeight={600}>هنوز فرایندی شروع نشده است</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>
            فرایندها زمانی ایجاد می‌شوند که یک بیزینس (مثل <strong>مراکز آزمون</strong>) یک فلو را شروع کند.
          </Typography>
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="جستجو (نام مدرسه، شناسه، ...)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
            sx={{ width: 280 }}
          />
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>گردش‌کار</InputLabel>
            <Select
              value={filterFlow}
              label="گردش‌کار"
              onChange={(e) => setFilterFlow(e.target.value)}
            >
              <MenuItem value="">همه گردش‌کارها</MenuItem>
              {flows.map((flow) => (
                <MenuItem key={flow.id} value={flow.key}>
                  {flow.name || flow.key}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>وضعیت</InputLabel>
            <Select
              value={filterStatus}
              label="وضعیت"
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <MenuItem value="">همه</MenuItem>
              <MenuItem value="ACTIVE">در حال انجام</MenuItem>
              <MenuItem value="COMPLETED">تکمیل شده</MenuItem>
              <MenuItem value="CANCELED">لغو شده</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>دامین</InputLabel>
            <Select
              value={filterDomain}
              label="دامین"
              onChange={(e) => setFilterDomain(e.target.value)}
            >
              <MenuItem value="">همه دامین‌ها</MenuItem>
              {domains.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.name || d.id}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>نوع موضوع</InputLabel>
            <Select
              value={filterSubjectType}
              label="نوع موضوع"
              onChange={(e) => setFilterSubjectType(e.target.value)}
            >
              <MenuItem value="">همه</MenuItem>
              <MenuItem value="school">مدرسه</MenuItem>
              <MenuItem value="user">کاربر</MenuItem>
              <MenuItem value="request">درخواست</MenuItem>
              <MenuItem value="document">سند</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>واحد (مدرسه/سازمان)</InputLabel>
            <Select
              value={filterSubjectId}
              label="واحد (مدرسه/سازمان)"
              onChange={(e) => setFilterSubjectId(e.target.value)}
            >
              <MenuItem value="">همه واحدها</MenuItem>
              {uniqueSubjects.map((subject) => (
                <MenuItem key={subject.id} value={subject.id}>
                  {subject.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table sx={{ '& .MuiTableCell-root': { textAlign: 'right' } }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'grey.800' : 'grey.50' }}>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>نوع</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>موضوع</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>گردش‌کار</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>مرحله فعلی</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>وضعیت</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>وظایف باز</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>تاریخ شروع</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>آخرین تغییر</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredInstances.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">فرایندی یافت نشد</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredInstances.map((instance) => (
                      <TableRow key={instance.id} hover>
                        <TableCell>
                          <Chip
                            label={getSubjectTypeName(instance.subject_type)}
                            size="small"
                            variant="outlined"
                            color="default"
                            sx={{ fontSize: '0.7rem' }}
                          />
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <SchoolIcon fontSize="small" color="action" />
                            <Box>
                              <Typography fontWeight={500} sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {getSubjectDisplayName(instance)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {instance.subject_id.slice(0, 16)}...
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Tooltip title={`مشاهده تعریف گردش‌کار`}>
                            <Link
                              component="button"
                              variant="body2"
                              onClick={() => {
                                const flow = flows.find(f => f.key === instance.flow_key)
                                if (flow) navigate(workflowHref(`specs/flows/${flow.id}`))
                              }}
                              sx={{ fontWeight: 500, cursor: 'pointer', textDecoration: 'none' }}
                            >
                              {instance.flow_name || instance.flow_key}
                            </Link>
                          </Tooltip>
                          <Typography variant="caption" display="block" color="text.secondary">
                            نسخه {instance.flow_version}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Box>
                            <Typography fontWeight={500} color="primary.main">
                              {getNodeName(instance.current_node || instance.current_state)}
                            </Typography>
                            {instance.current_node === 'parallel_reviews' && 
                              renderParallelReviewsStatus(instance.runtime_context)}
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Chip
                            icon={getStatusIcon(instance.status) || undefined}
                            label={getStatusLabel(instance.status)}
                            size="small"
                            color={getStatusColor(instance.status) as "primary" | "success" | "error" | "default"}
                          />
                        </TableCell>
                        <TableCell>
                          {instance.open_tasks !== undefined && Number(instance.open_tasks) > 0 ? (
                            <Chip
                              icon={<TaskIcon fontSize="small" />}
                              label={`${instance.open_tasks} وظیفه`}
                              size="small"
                              color="warning"
                              variant="outlined"
                            />
                          ) : (
                            <Typography color="text.secondary">-</Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {new Date(instance.created_at).toLocaleDateString('fa-IR')}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(instance.created_at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {new Date(instance.updated_at).toLocaleDateString('fa-IR')}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(instance.updated_at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                          </Typography>
                        </TableCell>
                        <TableCell align="left">
                          <Tooltip title="مشاهده جزئیات">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => handleViewDetail(instance)}
                            >
                              <ViewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {instance.status === 'ACTIVE' && (
                            <Tooltip title="لغو فرایند">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleCancel(instance.id)}
                              >
                                <CancelIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={total}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10))
                setPage(0)
              }}
              labelRowsPerPage="تعداد در صفحه:"
              labelDisplayedRows={({ from, to, count }) =>
                `${from}-${to} از ${count !== -1 ? count : `بیش از ${to}`}`
              }
            />
          </>
        )}
      </Paper>

      {/* Instance Detail Dialog */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TimelineIcon color="primary" />
            <Typography variant="h6">جزئیات فرایند</Typography>
            {selectedInstance && (
              <Chip
                label={getStatusLabel(selectedInstance.status)}
                size="small"
                color={getStatusColor(selectedInstance.status) as "primary" | "success" | "error" | "default"}
                sx={{ mr: 'auto' }}
              />
            )}
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          {selectedInstance !== null && selectedInstance !== undefined && (
            <Box>
              {/* Basic Info */}
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">موضوع فرایند</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                        <SchoolIcon color="primary" />
                        <Box>
                          <Typography fontWeight={600}>{getSubjectDisplayName(selectedInstance)}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {getSubjectTypeName(selectedInstance.subject_type)} • {selectedInstance.subject_id}
                          </Typography>
                        </Box>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">گردش‌کار</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                        <TimelineIcon color="primary" />
                        <Box>
                          <Typography fontWeight={600}>
                            {selectedInstance.flow_name || selectedInstance.flow_key}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            نسخه {selectedInstance.flow_version}
                          </Typography>
                        </Box>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">مرحله فعلی</Typography>
                      <Typography fontWeight={600} color="primary.main" sx={{ mt: 0.5 }}>
                        {getNodeName(selectedInstance.current_node || selectedInstance.current_state)}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">شناسه فرایند</Typography>
                      <Typography fontFamily="monospace" fontSize="0.8rem" sx={{ mt: 0.5 }}>
                        {selectedInstance.id}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>

              {/* وضعیت بررسی واحدها (سنجش، فناوری، حراست، امین اموال، ارزیابی) */}
              <ReviewUnitsBlock runtimeContext={selectedInstance.runtime_context as Record<string, unknown>} />

              <Divider sx={{ my: 2 }} />

              {/* Form Data — همیشه فرم فقط‌خواندنی (مثل سایر صفحات) */}
              {(selectedInstance.runtime_context as Record<string, unknown>)?.formData != null ? (
                <>
                  <FilledFormView
                    spec={formSpecForDetail ?? null}
                    values={(selectedInstance.runtime_context as Record<string, unknown>).formData as Record<string, unknown>}
                    title={getSubjectDisplayName(selectedInstance)}
                    defaultExpanded
                    loading={formSpecDetailLoading}
                  />
                  <Divider sx={{ my: 2 }} />
                </>
              ) : null}

              {/* History */}
              {selectedInstance.history && selectedInstance.history.length > 0 && (
                <>
                  <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <TimelineIcon fontSize="small" />
                    تاریخچه فرایند ({selectedInstance.history.length} رویداد)
                  </Typography>
                  <Stepper orientation="vertical" sx={{ mt: 2 }}>
                    {selectedInstance.history.slice(0, 10).map((h, idx) => {
                      const fromKey = h.from_state ?? (h as { from_node?: string }).from_node
                      const toKey = h.to_state ?? (h as { to_node?: string }).to_node
                      return (
                      <Step key={idx} active completed>
                        <StepLabel
                          StepIconComponent={() => (
                            <Box sx={{ 
                              width: 24, 
                              height: 24, 
                              borderRadius: '50%', 
                              bgcolor: h.action?.includes('APPROVE') || h.action?.includes('CREATE') ? 'success.main' : 
                                       h.action?.includes('REJECT') || h.action?.includes('CANCEL') ? 'error.main' : 'primary.main',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              {h.action?.includes('APPROVE') ? <CheckCircleIcon sx={{ fontSize: 14, color: 'white' }} /> :
                               h.action?.includes('REJECT') ? <ErrorIcon sx={{ fontSize: 14, color: 'white' }} /> :
                               <ArrowIcon sx={{ fontSize: 14, color: 'white' }} />}
                            </Box>
                          )}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography fontWeight={500}>
                              {getActionName(h.action)}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {new Date(h.changed_at || h.created_at || Date.now()).toLocaleDateString('fa-IR')} - {new Date(h.changed_at || h.created_at || Date.now()).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                            </Typography>
                          </Box>
                        </StepLabel>
                        <StepContent>
                          <Typography variant="body2" color="text.secondary">
                            {fromKey && `از ${getNodeName(fromKey)} `}
                            {toKey && `به ${getNodeName(toKey)}`}
                          </Typography>
                          {h.actor_role && (
                            <Typography variant="caption" color="text.secondary">
                              توسط: {getRoleName(h.actor_role)}
                            </Typography>
                          )}
                        </StepContent>
                      </Step>
                    ); })}
                  </Stepper>
                  {selectedInstance.history.length > 10 && (
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                      و {selectedInstance.history.length - 10} رویداد دیگر...
                    </Typography>
                  )}
                </>
              )}

              {/* Tasks */}
              {selectedInstance.tasks && selectedInstance.tasks.length > 0 && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <TaskIcon fontSize="small" />
                    وظایف مرتبط ({selectedInstance.tasks.length})
                  </Typography>
                  <List dense>
                    {selectedInstance.tasks.map((task, idx) => (
                      <ListItem key={idx} sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'grey.800' : 'grey.50', borderRadius: 1, mb: 1 }}>
                        <ListItemIcon>
                          <Chip
                            size="small"
                            label={
                              task.status === 'OPEN' ? 'باز' :
                              task.status === 'DONE' ? 'انجام شده' : 'لغو شده'
                            }
                            color={
                              task.status === 'OPEN' ? 'warning' :
                              task.status === 'DONE' ? 'success' : 'error'
                            }
                          />
                        </ListItemIcon>
                        <ListItemText
                          primary={getNodeName(task.state_key || task.task_key)}
                          secondary={`نقش: ${getRoleName(task.assigned_role)}`}
                        />
                      </ListItem>
                    ))}
                  </List>
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>بستن</Button>
          {selectedInstance && (
            <Button
              variant="outlined"
              startIcon={<OpenInNewIcon />}
              onClick={() => {
                const flow = flows.find(f => f.key === selectedInstance.flow_key)
                if (flow) {
                  navigate(workflowHref(`specs/flows/${flow.id}`))
                  setDetailOpen(false)
                }
              }}
            >
              مشاهده گردش‌کار
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  )
}
