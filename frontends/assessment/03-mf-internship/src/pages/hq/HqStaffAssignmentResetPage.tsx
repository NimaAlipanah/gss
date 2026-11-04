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
  fetchHqStaffAssignmentResetCandidates,
  HQ_INTERNSHIP_RESET_PAGE_SIZE,
  hqResetCourseStaffProfile,
  type HqStaffAssignmentResetCandidatesData,
} from '../../api/hqReset';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { resolveModuleAccessLevel } from '../../utils/internshipModuleAccess';
import { internshipStaffAssignmentStatusFa } from '../../utils/internshipResetLabels';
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
  { value: 'not_started', label: 'شروع‌نشده' },
  { value: 'eligible', label: 'واجد شرایط' },
  { value: 'admin_draft', label: 'پیش‌نویس اداری' },
  { value: 'submitted_to_region', label: 'ارسال به منطقه' },
  { value: 'region_approved', label: 'تأیید منطقه' },
  { value: 'region_rejected', label: 'رد منطقه' },
  { value: 'region_returned', label: 'بازگشت از منطقه' },
  { value: 'region_approved', label: 'تأیید و ثبت‌شده' },
  { value: 'submitted_to_hrm', label: 'تأیید و ثبت‌شده (قدیمی)' },
  { value: 'hrm_approved_locked', label: 'تأیید و ثبت‌شده (قدیمی)' },
  { value: 'hrm_rejected', label: 'ردشده' },
] as const;

const RESET_PROFILE_CONFIRM =
  'آیا از ریست نرم این پروفایل (حذف نمونهٔ فلو + حذف خطوط اداری + بازگشت وضعیت به اولیه) اطمینان دارید؟ ردیف پروفایل برای سال تحصیلی حفظ می‌شود.';

export function HqStaffAssignmentResetPage() {
  const theme = useTheme();
  const { canWrite, moduleAccess, effectiveRoles } = useInternshipModuleAccess();
  const resetCanWrite = canWrite('hq_internship_reset');
  const resetHidden = resolveModuleAccessLevel('hq_internship_reset', moduleAccess, effectiveRoles) === 'none';
  const resetReadOnly = !resetCanWrite && !resetHidden;

  const [provincePath, setProvincePath] = useState('');
  const [regionPath, setRegionPath] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [workflowStatus, setWorkflowStatus] = useState('');
  const [search, setSearch] = useState({
    provincePath: '',
    regionPath: '',
    schoolCode: '',
    academicYear: '',
    workflowStatus: '',
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<HqStaffAssignmentResetCandidatesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const d = await fetchHqStaffAssignmentResetCandidates({
        provincePath: search.provincePath.trim() || undefined,
        regionPath: search.regionPath.trim() || undefined,
        schoolCode: search.schoolCode.trim() || undefined,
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
    setSearch({ provincePath, regionPath, schoolCode, academicYear, workflowStatus });
    setPage(0);
  };

  useEffect(() => {
    void load();
  }, [load]);

  const rows = data?.courseStaffProfiles ?? [];
  const total = data?.pagination?.total ?? 0;
  const flowTitle = data?.flowTitleFa ?? 'تخصیص نیروی اداری';
  const warn = theme.palette.warning.main;
  const errMain = theme.palette.error.main;

  const onResetOne = async (profileId: string) => {
    if (!resetCanWrite) return;
    const id = String(profileId || '').trim();
    if (!id || !window.confirm(RESET_PROFILE_CONFIRM)) return;
    setBusyId(id);
    setErr(null);
    try {
      await hqResetCourseStaffProfile(id);
      setData((prev) => removeRowFromHqResetList(prev, 'courseStaffProfiles', 'profile_id', id));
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
                ریست فرآیند تخصیص نیروی اداری
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                لیست پروفایل‌های «{flowTitle}» — soft-reset (حفظ ردیف سال تحصیلی، حذف فلو و خطوط اداری)
              </Typography>
              <Alert severity="info" sx={{ mt: 0.5, py: 0.5 }}>
                ریست تخصیص اداری کلاس‌بندی را حذف نمی‌کند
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
                <InputLabel id="hq-staff-reset-status-label">وضعیت گردش‌کار</InputLabel>
                <Select
                  labelId="hq-staff-reset-status-label"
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
                    <TableCell>مدرسه</TableCell>
                    <TableCell>استان / منطقه</TableCell>
                    <TableCell>سال تحصیلی</TableCell>
                    <TableCell>سقف / تخصیص</TableCell>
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
                      const schoolName = String(row.school ?? '').trim();
                      const province = String(row.province ?? '').trim();
                      const region = String(row.region ?? '').trim();
                      const year = String(row.academic_year ?? '').trim();
                      const node = String(row.current_node ?? '').trim();
                      const instanceId = String(row.flow_instance_id ?? '').trim();
                      const statusKey = String(row.workflow_status || row.flow_business_state || '').trim();
                      const capTotal = Number(row.hour_cap_total ?? 0);
                      const capAlloc = Number(row.hour_cap_allocated ?? 0);
                      return (
                        <TableRow key={pid} hover>
                          <TableCell>{flowTitle}</TableCell>
                          <TableCell>
                            <Typography variant="body2">{schoolName || '—'}</Typography>
                            {row.tracking_code ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                {toPersianDigits(String(row.tracking_code))}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell>{[province, region].filter(Boolean).join(' / ') || '—'}</TableCell>
                          <TableCell>{year ? toPersianDigits(year) : '—'}</TableCell>
                          <TableCell>
                            {`${toPersianDigits(String(capAlloc))} / ${toPersianDigits(String(capTotal))}`}
                          </TableCell>
                          <TableCell>
                            <Chip size="small" label={internshipStaffAssignmentStatusFa(statusKey)} variant="outlined" />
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
