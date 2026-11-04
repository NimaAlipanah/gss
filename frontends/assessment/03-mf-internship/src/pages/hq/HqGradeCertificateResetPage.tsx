import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import DangerousOutlinedIcon from '@mui/icons-material/DangerousOutlined';
import FilterListOutlinedIcon from '@mui/icons-material/FilterListOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import {
  fetchHqGradeCertificateResetCandidates,
  HQ_INTERNSHIP_RESET_PAGE_SIZE,
  hqResetClassGradeProfile,
  type HqGradeCertificateResetCandidatesData,
} from '../../api/hqReset';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { resolveModuleAccessLevel } from '../../utils/internshipModuleAccess';
import {
  internshipGradeCertificateStatusFa,
  internshipPeriodLocationFa,
} from '../../utils/internshipResetLabels';
import { navigateLegacyHash } from '../../utils/legacyHashRoute';
import { removeRowFromHqResetList } from '../../utils/hqResetListState';
import { toPersianDigits } from '../../utils/persianDigits';
import { HQ_EMBEDDED_PAGE_SX, HQ_EMBEDDED_STACK_SX } from './hqEmbeddedLayout';
import { hqWorkflowRtlDataTableSx, hqWorkflowSectionHeaderRowSx } from './hqWorkflowUiStyles';

function asciiDigitsToFa(s: string): string {
  return s.replace(/[0-9]/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)] ?? ch);
}

const WORKFLOW_STATUS_FILTERS = [
  { value: '', label: 'همه وضعیت‌ها' },
  { value: 'not_started', label: 'شروع نشده' },
  { value: 'supervisor_draft', label: 'پیش‌نویس مربی' },
  { value: 'workshop_draft', label: 'پیش‌نویس کارشناس' },
  { value: 'in_progress', label: 'در حال ثبت' },
  { value: 'pending_manager_review', label: 'در دست بررسی مدیر' },
  { value: 'returned_to_supervisor', label: 'بازگشت به مربی' },
  { value: 'manager_in_progress', label: 'در حال ثبت مدیر' },
  { value: 'manager_approved', label: 'تأیید نهایی' },
  { value: 'both_submitted', label: 'ارسال هر دو بخش' },
] as const;

const RESET_PROFILE_CONFIRM =
  'آیا از ریست نرم این پروفایل (حذف فلو، پاک‌سازی نمرات، snapshot و گواهی‌های صادرشده) اطمینان دارید؟ کلاس و کلاس‌بندی حفظ می‌شوند.';

export function HqGradeCertificateResetPage() {
  const theme = useTheme();
  const { canWrite, moduleAccess, effectiveRoles } = useInternshipModuleAccess();
  const resetCanWrite = canWrite('hq_internship_reset');
  const resetHidden = resolveModuleAccessLevel('hq_internship_reset', moduleAccess, effectiveRoles) === 'none';
  const resetReadOnly = !resetCanWrite && !resetHidden;

  const [provincePath, setProvincePath] = useState('');
  const [regionPath, setRegionPath] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [classQuery, setClassQuery] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [workflowStatus, setWorkflowStatus] = useState('');
  const [search, setSearch] = useState({
    provincePath: '',
    regionPath: '',
    schoolCode: '',
    classQuery: '',
    academicYear: '',
    workflowStatus: '',
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<HqGradeCertificateResetCandidatesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const d = await fetchHqGradeCertificateResetCandidates({
        provincePath: search.provincePath.trim() || undefined,
        regionPath: search.regionPath.trim() || undefined,
        schoolCode: search.schoolCode.trim() || undefined,
        classQuery: search.classQuery.trim() || undefined,
        academicYear: search.academicYear.trim() || undefined,
        workflowStatus: search.workflowStatus.trim() || undefined,
        limit: HQ_INTERNSHIP_RESET_PAGE_SIZE,
        offset: page * HQ_INTERNSHIP_RESET_PAGE_SIZE,
      });
      setData(d);
    } catch (e) {
      setData(null);
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  const applyFilters = () => {
    setSearch({ provincePath, regionPath, schoolCode, classQuery, academicYear, workflowStatus });
    setPage(0);
  };

  useEffect(() => {
    void load();
  }, [load]);

  const rows = data?.classGradeProfiles ?? [];
  const total = data?.pagination?.total ?? 0;
  const flowTitle = data?.flowTitleFa ?? 'ثبت نمره و گواهینامه';
  const warn = theme.palette.warning.main;
  const errMain = theme.palette.error.main;

  const onResetOne = async (profileId: string) => {
    if (!resetCanWrite) return;
    const id = String(profileId || '').trim();
    if (!id || !window.confirm(RESET_PROFILE_CONFIRM)) return;
    setBusyId(id);
    setErr(null);
    try {
      await hqResetClassGradeProfile(id);
      setData((prev) => removeRowFromHqResetList(prev, 'classGradeProfiles', 'profile_id', id));
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  if (resetHidden) {
    return (
      <Box dir="rtl" sx={{ ...HQ_EMBEDDED_PAGE_SX, p: 2 }}>
        <Alert severity="warning" sx={{ maxWidth: 560, mx: 'auto' }}>
          دسترسی به «ریست فرایند» در ماتریس نقش‌ها برای شما تعریف نشده است.
        </Alert>
      </Box>
    );
  }

  return (
    <Box dir="rtl" sx={{ ...HQ_EMBEDDED_PAGE_SX, bgcolor: 'transparent', pt: 1.5 }}>
      <Stack sx={{ ...HQ_EMBEDDED_STACK_SX, maxWidth: 1200, mx: 'auto' }}>
        {resetReadOnly ? <Alert severity="info">حالت مشاهده — امکان ریست برای نقش فعال شما غیرفعال است.</Alert> : null}

        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, md: 2.75 },
            borderRadius: 2,
            border: '1px solid',
            borderColor: alpha(warn, 0.45),
            background: `linear-gradient(125deg, ${alpha(warn, 0.18)} 0%, ${alpha(errMain, 0.07)} 42%, ${alpha(theme.palette.background.paper, 1)} 100%)`,
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} gap={2} justifyContent="space-between" alignItems={{ md: 'flex-start' }}>
            <Stack gap={1} sx={{ minWidth: 0 }}>
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                <DangerousOutlinedIcon sx={{ fontSize: 30, color: errMain }} />
                <Typography variant="overline" fontWeight={800} sx={{ letterSpacing: 1, color: 'error.dark' }}>
                  عملیات حساس ستاد
                </Typography>
              </Stack>
              <Typography variant="h5" component="h1" fontWeight={800}>
                ریست فرآیند ثبت نمره و گواهینامه
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                لیست پروفایل‌های «{flowTitle}» — soft-reset (حفظ کلاس، حذف فلو، نمرات، snapshot و گواهی)
              </Typography>
              <Alert severity="info" sx={{ mt: 0.5, py: 0.5 }}>
                ریست نمره/گواهی کلاس‌بندی و کلاس عملیاتی را حذف نمی‌کند
              </Alert>
            </Stack>
            <Button size="small" variant="outlined" startIcon={<TuneOutlinedIcon />} onClick={() => navigateLegacyHash('workflows/hq-runtime')}>
              تنظیمات زمان اجرا
            </Button>
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={hqWorkflowSectionHeaderRowSx(theme, { roundTop: true })}>
            <Stack direction="row" gap={1} alignItems="center">
              <FilterListOutlinedIcon sx={{ fontSize: 20, opacity: 0.92 }} />
              <Typography variant="subtitle2" fontWeight={800}>
                فیلتر و بارگذاری
              </Typography>
            </Stack>
          </Box>
          <Box sx={{ p: 1.75 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} flexWrap="wrap" alignItems={{ sm: 'flex-end' }}>
              <TextField
                label="پیشوند استان (اختیاری)"
                size="small"
                value={provincePath}
                onChange={(e) => setProvincePath(e.target.value)}
                placeholder="IR2O2O8"
                sx={{ minWidth: 180, flex: '1 1 160px' }}
                inputProps={{ dir: 'ltr', style: { textAlign: 'left' } }}
              />
              <TextField
                label="پیشوند منطقه (اختیاری)"
                size="small"
                value={regionPath}
                onChange={(e) => setRegionPath(e.target.value)}
                placeholder="IR2O2O8Oh"
                sx={{ minWidth: 180, flex: '1 1 160px' }}
                inputProps={{ dir: 'ltr', style: { textAlign: 'left' } }}
              />
              <TextField
                label="مدرسه / کد مدرسه"
                size="small"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder="نام یا کد"
                sx={{ minWidth: 180, flex: '1 1 160px' }}
              />
              <TextField
                label="کلاس / رشته"
                size="small"
                value={classQuery}
                onChange={(e) => setClassQuery(e.target.value)}
                placeholder="نام کلاس یا رشته"
                sx={{ minWidth: 160, flex: '1 1 140px' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyFilters();
                }}
              />
              <TextField
                label="سال تحصیلی"
                size="small"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="۱۴۰۴-۱۴۰۵"
                sx={{ minWidth: 140, flex: '1 1 120px' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyFilters();
                }}
              />
              <FormControl size="small" sx={{ minWidth: 180, flex: '1 1 160px' }}>
                <InputLabel id="hq-grade-reset-status-label">وضعیت گردش‌کار</InputLabel>
                <Select
                  labelId="hq-grade-reset-status-label"
                  label="وضعیت گردش‌کار"
                  value={workflowStatus}
                  onChange={(e) => setWorkflowStatus(String(e.target.value))}
                >
                  {WORKFLOW_STATUS_FILTERS.map((opt) => (
                    <MenuItem key={opt.value || 'all'} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Box sx={{ flex: 1, minWidth: 8 }} />
              <Stack direction="row" gap={0.5}>
                <Button variant="contained" onClick={applyFilters} disabled={loading} startIcon={<RefreshOutlinedIcon />}>
                  به‌روزرسانی فهرست
                </Button>
                <Tooltip title="بارگذاری مجدد">
                  <span>
                    <IconButton color="primary" onClick={() => void load()} disabled={loading} aria-label="بارگذاری مجدد">
                      <RestartAltOutlinedIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Stack>
          </Box>
        </Paper>

        {loading ? <LinearProgress sx={{ borderRadius: 1 }} /> : null}
        {err ? (
          <Alert severity="error" onClose={() => setErr(null)}>
            {err}
          </Alert>
        ) : null}

        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={hqWorkflowSectionHeaderRowSx(theme, { roundTop: true })}>
            <Typography variant="subtitle2" fontWeight={800}>
              پروفایل‌های قابل ریست
            </Typography>
          </Box>
          <Box sx={{ p: { xs: 1, sm: 2 } }}>
            <TableContainer sx={{ maxHeight: 560, borderRadius: 1, border: '1px solid', borderColor: 'divider', direction: 'rtl' }}>
              <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
                <TableHead>
                  <TableRow>
                    <TableCell>نام فلو</TableCell>
                    <TableCell>کلاس</TableCell>
                    <TableCell>مدرسه</TableCell>
                    <TableCell>استان / منطقه</TableCell>
                    <TableCell>هنرجو / گواهی</TableCell>
                    <TableCell>وضعیت</TableCell>
                    <TableCell>مرحلهٔ فلو</TableCell>
                    <TableCell align="center">عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8}>
                        <Typography color="text.secondary" align="center" sx={{ py: 2 }}>
                          رکوردی نیست.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => {
                      const pid = String(row.profile_id ?? '');
                      const className = String(row.class_name ?? '').trim();
                      const schoolName = String(row.school ?? '').trim();
                      const province = String(row.province ?? '').trim();
                      const region = String(row.region ?? '').trim();
                      const major = String(row.major ?? '').trim();
                      const grade = String(row.grade ?? '').trim();
                      const node = String(row.current_node ?? '').trim();
                      const instanceId = String(row.flow_instance_id ?? '').trim();
                      const statusKey = String(row.workflow_status || row.flow_business_state || '').trim();
                      const studentCount = Number(row.student_count ?? row.grade_row_count ?? 0);
                      const certCount = Number(row.certificate_count ?? 0);
                      const periodLabel = internshipPeriodLocationFa(row.period_type, row.location_scope);
                      return (
                        <TableRow key={pid} hover>
                          <TableCell>{flowTitle}</TableCell>
                          <TableCell>
                            <Typography variant="body2">{className || '—'}</Typography>
                            {[major, grade ? `پایه ${toPersianDigits(grade)}` : null, periodLabel !== '—' ? periodLabel : null]
                              .filter(Boolean)
                              .map((part, i) => (
                                <Typography key={i} variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                  {part}
                                </Typography>
                              ))}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{schoolName || '—'}</Typography>
                            {row.tracking_code ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                {toPersianDigits(String(row.tracking_code))}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell>{[province, region].filter(Boolean).join(' / ') || '—'}</TableCell>
                          <TableCell>
                            {`${toPersianDigits(String(studentCount))} هنرجو`}
                            {certCount > 0 ? (
                              <Typography variant="caption" color="error.main" sx={{ display: 'block' }}>
                                {toPersianDigits(String(certCount))} گواهی صادرشده
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Chip size="small" label={internshipGradeCertificateStatusFa(statusKey)} variant="outlined" />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{node || '—'}</Typography>
                            {instanceId ? (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ fontFamily: 'monospace', direction: 'ltr', display: 'block', textAlign: 'right' }}
                              >
                                {instanceId.slice(0, 8)}…
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell align="center">
                            <Tooltip title={`شناسه پروفایل: ${pid}`} arrow>
                              <Button
                                size="small"
                                color="error"
                                variant="contained"
                                disableElevation
                                disabled={!!busyId || !resetCanWrite}
                                onClick={() => void onResetOne(pid)}
                                startIcon={<DangerousOutlinedIcon sx={{ fontSize: 18 }} />}
                              >
                                ریست
                              </Button>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={total}
              page={page}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={HQ_INTERNSHIP_RESET_PAGE_SIZE}
              rowsPerPageOptions={[HQ_INTERNSHIP_RESET_PAGE_SIZE]}
              labelRowsPerPage="در هر صفحه"
              labelDisplayedRows={({ from, to, count }) =>
                `${asciiDigitsToFa(String(from))}–${asciiDigitsToFa(String(to))} از ${asciiDigitsToFa(String(count === -1 ? total : count))}`
              }
            />
          </Box>
        </Paper>
      </Stack>
    </Box>
  );
}
