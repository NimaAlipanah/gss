import { useState, useEffect } from 'react'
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Divider,
  Card,
  CardContent,
  Grid,
  Tooltip,
  Link,
} from '@mui/material'
import {
  Search as SearchIcon,
  Visibility as ViewIcon,
  CheckCircle as ClaimIcon,
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  Assignment as AssignmentIcon,
  HourglassEmpty as PendingIcon,
  Done as DoneIcon,
  Error as ErrorIcon,
  Link as LinkIcon,
  Person as PersonIcon,
  Schedule as ScheduleIcon,
  OpenInNew as OpenInNewIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { workflowHref } from '../utils/workflowBase'
import { tasksApi, TaskInstance, flowSpecsApi, FlowSpec, domainsApi, Domain } from '../api'

interface ExtendedTaskInstance extends TaskInstance {
  flow_name?: string
  subject_name?: string
  subject_code?: string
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
  USER: 'کاربر',
}

export default function Jobs() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<ExtendedTaskInstance[]>([])
  const [flows, setFlows] = useState<FlowSpec[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [total, setTotal] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('')
  const [filterRole, setFilterRole] = useState<string>('')
  const [filterDomain, setFilterDomain] = useState<string>('')
  const [filterSubjectType, setFilterSubjectType] = useState<string>('')
  const [filterSubjectId, setFilterSubjectId] = useState<string>('')
  const [domains, setDomains] = useState<Domain[]>([])
  const [selectedTask, setSelectedTask] = useState<ExtendedTaskInstance | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  // Get unique subjects for filter dropdown
  const uniqueSubjects = tasks.reduce((acc, task) => {
    if (task.subject_id && !acc.find(s => s.id === task.subject_id)) {
      acc.push({
        id: task.subject_id,
        name: task.subject_name || task.subject_id,
        code: task.subject_code,
      });
    }
    return acc;
  }, [] as Array<{ id: string; name: string; code?: string }>);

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

  const fetchTasks = async () => {
    try {
      setLoading(true)
      const params: { page: number; limit: number; status?: string; assignedRole?: string; domain?: string } = {
        page: page + 1,
        limit: rowsPerPage,
      }
      if (filterStatus) params.status = filterStatus
      if (filterRole) params.assignedRole = filterRole
      if (filterDomain) params.domain = filterDomain

      const response = await tasksApi.list(params)
      setTasks(response.data.items as ExtendedTaskInstance[])
      setTotal(response.data.pagination.total)
      setError(null)
    } catch (err) {
      console.error('Error fetching tasks:', err)
      setError('خطا در دریافت لیست وظایف')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFlows()
    fetchDomains()
  }, [])

  useEffect(() => {
    fetchTasks()
  }, [page, rowsPerPage, filterStatus, filterRole, filterDomain])

  const handleCancel = async (id: string) => {
    if (!confirm('آیا از لغو این وظیفه اطمینان دارید؟')) return
    try {
      await tasksApi.cancel(id)
      fetchTasks()
    } catch (err) {
      console.error('Error canceling task:', err)
    }
  }

  const handleClaim = async (task: ExtendedTaskInstance) => {
    try {
      await tasksApi.claim(task.id, 'current-user-id')
      fetchTasks()
    } catch (err) {
      console.error('Error claiming task:', err)
    }
  }

  const handleViewDetail = async (task: ExtendedTaskInstance) => {
    try {
      const response = await tasksApi.get(task.id)
      setSelectedTask(response.data as ExtendedTaskInstance)
      setDetailOpen(true)
    } catch (err) {
      console.error('Error fetching task details:', err)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'OPEN':
        return 'warning'
      case 'DONE':
        return 'success'
      case 'CANCELED':
        return 'error'
      default:
        return 'default'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'OPEN':
        return 'در انتظار انجام'
      case 'DONE':
        return 'انجام شده'
      case 'CANCELED':
        return 'لغو شده'
      default:
        return status
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'OPEN':
        return <PendingIcon fontSize="small" />
      case 'DONE':
        return <DoneIcon fontSize="small" />
      case 'CANCELED':
        return <ErrorIcon fontSize="small" />
      default:
        return null
    }
  }

  const getNodeName = (node: string) => {
    return NODE_NAMES[node] || node
  }

  const getRoleName = (role: string) => {
    return ROLE_NAMES[role] || role
  }

  const getSubjectTypeName = (type: string) => {
    return SUBJECT_TYPE_NAMES[type] || type
  }

  const isDueOverdue = (dueAt: string) => {
    return new Date(dueAt) < new Date()
  }

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch = !searchTerm || (
      (t.task_key || '').includes(searchTerm) ||
      (t.assigned_role || '').includes(searchTerm) ||
      (t.flow_key || '').includes(searchTerm) ||
      (t.flow_name || '').includes(searchTerm) ||
      (t.instance_id || '').includes(searchTerm) ||
      (t.subject_id || '').includes(searchTerm) ||
      (t.subject_name || '').includes(searchTerm)
    )
    const matchesSubjectType = !filterSubjectType || t.subject_type === filterSubjectType
    const matchesSubjectId = !filterSubjectId || t.subject_id === filterSubjectId
    return matchesSearch && matchesSubjectType && matchesSubjectId
  })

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
          برای مدیریت وظایف بیزینسی، به کارتابل پنل مربوط به هر سرویس (مثلاً مراکز آزمون) مراجعه کنید.
        </Typography>
      </Alert>

      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            همه وظایف
          </Typography>
          <Typography variant="body1" color="text.secondary">
            نمای کلی همه وظایف سیستم - برای مانیتورینگ و عیب‌یابی
          </Typography>
        </Box>
        <IconButton onClick={fetchTasks} disabled={loading} title="بروزرسانی">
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
              <Typography variant="h4" color="warning.main" fontWeight={700}>
                {tasks.filter(t => t.status === 'OPEN').length}
              </Typography>
              <Typography variant="body2" color="text.secondary">در انتظار انجام</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card variant="outlined">
            <CardContent sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="h4" color="success.main" fontWeight={700}>
                {tasks.filter(t => t.status === 'DONE').length}
              </Typography>
              <Typography variant="body2" color="text.secondary">انجام شده</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card variant="outlined">
            <CardContent sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="h4" color="error.main" fontWeight={700}>
                {tasks.filter(t => t.status === 'CANCELED').length}
              </Typography>
              <Typography variant="body2" color="text.secondary">لغو شده</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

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
            placeholder="جستجو (نقش، فرایند، ...)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
            sx={{ width: 250 }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>وضعیت</InputLabel>
            <Select
              value={filterStatus}
              label="وضعیت"
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <MenuItem value="">همه</MenuItem>
              <MenuItem value="OPEN">در انتظار انجام</MenuItem>
              <MenuItem value="DONE">انجام شده</MenuItem>
              <MenuItem value="CANCELED">لغو شده</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>نقش مسئول</InputLabel>
            <Select
              value={filterRole}
              label="نقش مسئول"
              onChange={(e) => setFilterRole(e.target.value)}
            >
              <MenuItem value="">همه نقش‌ها</MenuItem>
              {Object.entries(ROLE_NAMES).map(([key, label]) => (
                <MenuItem key={key} value={key}>{label}</MenuItem>
              ))}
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
                  {subject.name} {subject.code ? `(${subject.code})` : ''}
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
                    <TableCell align="right" sx={{ fontWeight: 600 }}>واحد</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>مرحله / وظیفه</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>گردش‌کار مرتبط</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>شناسه فرایند</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>نقش مسئول</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>وضعیت</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>مهلت انجام</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>تاریخ ایجاد</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredTasks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} align="center" sx={{ py: 6 }}>
                        <Box sx={{ textAlign: 'center' }}>
                          <AssignmentIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                          <Typography variant="h6" color="text.secondary" gutterBottom>
                            هنوز وظیفه‌ای ایجاد نشده
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 500, mx: 'auto' }}>
                            وظایف زمانی ایجاد می‌شوند که یک <strong>فرایند</strong> به مرحله‌ای برسد که نیاز به تصمیم کاربر دارد.
                          </Typography>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTasks.map((task) => (
                      <TableRow key={task.id} hover>
                        <TableCell>
                          <Chip
                            label={getSubjectTypeName(task.subject_type || '')}
                            size="small"
                            variant="outlined"
                            color="default"
                            sx={{ fontSize: '0.7rem' }}
                          />
                        </TableCell>
                        <TableCell>
                          <Box>
                            <Typography fontWeight={500}>
                              {task.subject_name || '-'}
                            </Typography>
                            {task.subject_code && (
                              <Typography variant="caption" color="text.secondary">
                                کد: {task.subject_code}
                              </Typography>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Box>
                            <Typography fontWeight={500} color="primary.main">
                              {getNodeName(task.task_key || task.state_key || '')}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              کلید: {task.task_key || task.state_key}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Tooltip title="مشاهده تعریف گردش‌کار">
                            <Link
                              component="button"
                              variant="body2"
                              onClick={() => {
                                const flow = flows.find(f => f.key === task.flow_key)
                                if (flow) navigate(workflowHref(`specs/flows/${flow.id}`))
                              }}
                              sx={{ fontWeight: 500, cursor: 'pointer', textDecoration: 'none' }}
                            >
                              {task.flow_name || task.flow_key || '-'}
                            </Link>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <Tooltip title="مشاهده جزئیات فرایند">
                            <Link
                              component="button"
                              variant="body2"
                              onClick={() => navigate(`/flow-monitor/instances?id=${task.instance_id}`)}
                              sx={{ 
                                fontFamily: 'monospace', 
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                                textDecoration: 'none',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.5
                              }}
                            >
                              <LinkIcon fontSize="small" />
                              {task.instance_id?.slice(0, 8)}...
                            </Link>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <Chip 
                            icon={<PersonIcon fontSize="small" />}
                            label={getRoleName(task.assigned_role || 'USER')} 
                            size="small" 
                            variant="outlined" 
                          />
                          {task.assigned_user_id && (
                            <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                              کاربر: {task.assigned_user_id.slice(0, 8)}...
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Chip
                            icon={getStatusIcon(task.status) || undefined}
                            label={getStatusLabel(task.status)}
                            size="small"
                            color={getStatusColor(task.status) as "warning" | "success" | "error" | "default"}
                          />
                        </TableCell>
                        <TableCell>
                          {task.due_at ? (
                            <Box>
                              <Typography 
                                variant="body2" 
                                color={isDueOverdue(task.due_at) ? 'error.main' : 'text.primary'}
                                sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                              >
                                <ScheduleIcon fontSize="small" />
                                {new Date(task.due_at).toLocaleDateString('fa-IR')}
                              </Typography>
                              {isDueOverdue(task.due_at) && (
                                <Chip label="سررسید گذشته" size="small" color="error" variant="outlined" sx={{ mt: 0.5 }} />
                              )}
                            </Box>
                          ) : (
                            <Typography color="text.secondary">-</Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {new Date(task.created_at).toLocaleDateString('fa-IR')}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(task.created_at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Tooltip title="مشاهده جزئیات">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => handleViewDetail(task)}
                            >
                              <ViewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {task.status === 'OPEN' && (
                            <>
                              <Tooltip title="تخصیص به خودم">
                                <IconButton 
                                  size="small" 
                                  color="success"
                                  onClick={() => handleClaim(task)}
                                >
                                  <ClaimIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="لغو وظیفه">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => handleCancel(task.id)}
                                >
                                  <CancelIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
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

      {/* Task Detail Dialog */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AssignmentIcon color="primary" />
            <Typography variant="h6">جزئیات وظیفه</Typography>
            {selectedTask && (
              <Chip
                label={getStatusLabel(selectedTask.status)}
                size="small"
                color={getStatusColor(selectedTask.status) as "warning" | "success" | "error" | "default"}
                sx={{ mr: 'auto' }}
              />
            )}
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          {selectedTask && (
            <Box>
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">مرحله / وظیفه</Typography>
                      <Typography fontWeight={600} color="primary.main" sx={{ mt: 0.5 }}>
                        {getNodeName(selectedTask.task_key || selectedTask.state_key || '')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        کلید: {selectedTask.task_key || selectedTask.state_key}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">نقش مسئول</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                        <PersonIcon color="primary" />
                        <Typography fontWeight={600}>
                          {getRoleName(selectedTask.assigned_role || 'USER')}
                        </Typography>
                      </Box>
                      {selectedTask.assigned_user_id && (
                        <Typography variant="caption" color="text.secondary">
                          کاربر: {selectedTask.assigned_user_id}
                        </Typography>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">گردش‌کار مرتبط</Typography>
                      <Typography fontWeight={600} sx={{ mt: 0.5 }}>
                        {selectedTask.flow_name || selectedTask.flow_key}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">شناسه فرایند مرتبط</Typography>
                      <Link
                        component="button"
                        onClick={() => {
                          navigate(`/flow-monitor/instances?id=${selectedTask.instance_id}`)
                          setDetailOpen(false)
                        }}
                        sx={{ 
                          fontFamily: 'monospace', 
                          fontSize: '0.8rem', 
                          mt: 0.5,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.5,
                          cursor: 'pointer',
                          textDecoration: 'none'
                        }}
                      >
                        <LinkIcon fontSize="small" />
                        {selectedTask.instance_id}
                      </Link>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">شناسه وظیفه</Typography>
                      <Typography fontFamily="monospace" fontSize="0.75rem" sx={{ mt: 0.5 }}>
                        {selectedTask.id}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">تاریخ ایجاد</Typography>
                      <Typography sx={{ mt: 0.5 }}>
                        {new Date(selectedTask.created_at).toLocaleDateString('fa-IR')} - {new Date(selectedTask.created_at).toLocaleTimeString('fa-IR')}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                {selectedTask.subject_type && (
                  <Grid item xs={12} sm={6}>
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="caption" color="text.secondary">موضوع</Typography>
                        <Typography fontWeight={500} sx={{ mt: 0.5 }}>
                          {getSubjectTypeName(selectedTask.subject_type)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          شناسه: {selectedTask.subject_id}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                )}
                {selectedTask.due_at && (
                  <Grid item xs={12} sm={6}>
                    <Card variant="outlined" sx={{ borderColor: isDueOverdue(selectedTask.due_at) ? 'error.main' : undefined }}>
                      <CardContent>
                        <Typography variant="caption" color="text.secondary">مهلت انجام</Typography>
                        <Typography 
                          fontWeight={500} 
                          color={isDueOverdue(selectedTask.due_at) ? 'error.main' : 'text.primary'}
                          sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}
                        >
                          <ScheduleIcon fontSize="small" />
                          {new Date(selectedTask.due_at).toLocaleDateString('fa-IR')}
                        </Typography>
                        {isDueOverdue(selectedTask.due_at) && (
                          <Chip label="سررسید گذشته" size="small" color="error" sx={{ mt: 0.5 }} />
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                )}
              </Grid>

              {selectedTask.decision && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>
                    تصمیم ثبت شده
                  </Typography>
                  <Box
                    component="pre"
                    sx={{
                      p: 2,
                      bgcolor: (theme) => theme.palette.mode === 'dark' ? 'grey.800' : 'grey.50',
                      borderRadius: 1,
                      fontSize: '0.8rem',
                      overflow: 'auto',
                      direction: 'ltr',
                      textAlign: 'left',
                      border: 1,
                      borderColor: 'divider',
                    }}
                  >
                    {JSON.stringify(selectedTask.decision, null, 2)}
                  </Box>
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>بستن</Button>
          {selectedTask && (
            <>
              <Button
                variant="outlined"
                startIcon={<OpenInNewIcon />}
                onClick={() => {
                  navigate(`/flow-monitor/instances?id=${selectedTask.instance_id}`)
                  setDetailOpen(false)
                }}
              >
                مشاهده فرایند مرتبط
              </Button>
              {selectedTask.status === 'OPEN' && (
                <Button
                  variant="contained"
                  color="success"
                  startIcon={<ClaimIcon />}
                  onClick={() => {
                    handleClaim(selectedTask)
                    setDetailOpen(false)
                  }}
                >
                  تخصیص به خودم
                </Button>
              )}
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  )
}
