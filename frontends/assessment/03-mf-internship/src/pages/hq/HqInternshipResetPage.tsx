import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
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
  fetchHqInternshipResetCandidates,
  HQ_INTERNSHIP_RESET_PAGE_SIZE,
  hqResetInternshipCase,
  hqResetInternshipPermitInstance,
  type HqInternshipResetCandidatesData,
} from '../../api/hqReset';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { resolveModuleAccessLevel } from '../../utils/internshipModuleAccess';
import {
  internshipCaseStatusFa,
  internshipPeriodLocationFa,
  internshipPermitStatusFa,
} from '../../utils/internshipResetLabels';
import { navigateLegacyHash } from '../../utils/legacyHashRoute';
import { removeRowFromHqResetList } from '../../utils/hqResetListState';
import { HQ_EMBEDDED_PAGE_SX, HQ_EMBEDDED_STACK_SX } from './hqEmbeddedLayout';
import { hqWorkflowPrimaryTabsSx, hqWorkflowRtlDataTableSx, hqWorkflowSectionHeaderRowSx } from './hqWorkflowUiStyles';

function asciiDigitsToFa(s: string): string {
  return s.replace(/[0-9]/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)] ?? ch);
}

const RESET_PERMIT_CONFIRM =
  'آیا از حذف کامل این مجوز (نمونهٔ فلو + ردیف دامنه) اطمینان دارید؟ این عملیات غیرقابل بازگشت است.';

const RESET_CASE_CONFIRM =
  'آیا از ریست کامل این پروندهٔ مجوز (همهٔ نمونه‌های فلو فعال + بازگشت به پیش‌نویس) اطمینان دارید؟';

export function HqInternshipResetPage({ embeddedInShell = false }: { embeddedInShell?: boolean }) {
  const theme = useTheme();
  const { canWrite, moduleAccess, effectiveRoles } = useInternshipModuleAccess();
  const resetCanWrite = canWrite('hq_internship_reset');
  const resetHidden = resolveModuleAccessLevel('hq_internship_reset', moduleAccess, effectiveRoles) === 'none';
  const resetReadOnly = !resetCanWrite && !resetHidden;

  const [tab, setTab] = useState(0);
  const [year, setYear] = useState('');
  const [provincePath, setProvincePath] = useState('');
  const [regionPath, setRegionPath] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [search, setSearch] = useState({
    year: '',
    provincePath: '',
    regionPath: '',
    schoolCode: '',
  });
  const [permitPage, setPermitPage] = useState(0);
  const [casePage, setCasePage] = useState(0);
  const [data, setData] = useState<HqInternshipResetCandidatesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const kind = tab === 0 ? 'permits' : 'cases';
      const page = tab === 0 ? permitPage : casePage;
      const d = await fetchHqInternshipResetCandidates({
        academicYearId: search.year.trim() || undefined,
        provincePath: search.provincePath.trim() || undefined,
        regionPath: search.regionPath.trim() || undefined,
        schoolCode: search.schoolCode.trim() || undefined,
        kind,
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
  }, [search, tab, permitPage, casePage]);

  const applyFilters = () => {
    setSearch({ year, provincePath, regionPath, schoolCode });
    setPermitPage(0);
    setCasePage(0);
  };

  useEffect(() => {
    void load();
  }, [load]);

  const onResetPermit = async (instanceId: string) => {
    if (!resetCanWrite) return;
    const id = String(instanceId || '').trim();
    if (!id || !window.confirm(RESET_PERMIT_CONFIRM)) return;
    setBusyId(id);
    setErr(null);
    try {
      await hqResetInternshipPermitInstance(id);
      setData((prev) => removeRowFromHqResetList(prev, 'permitRequests', 'instance_id', id));
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const onResetCase = async (caseId: string) => {
    if (!resetCanWrite) return;
    const id = String(caseId || '').trim();
    if (!id || !window.confirm(RESET_CASE_CONFIRM)) return;
    setBusyId(`case:${id}`);
    setErr(null);
    try {
      await hqResetInternshipCase(id);
      setData((prev) => removeRowFromHqResetList(prev, 'timingCases', 'case_id', id));
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const permitRows = data?.permitRequests ?? [];
  const caseRows = data?.timingCases ?? [];
  const permitTotal = data?.pagination?.permitTotal ?? 0;
  const caseTotal = data?.pagination?.caseTotal ?? 0;
  const flowTitle = data?.flowTitleFa ?? 'فرآیند کسب مجوز زمان‌بندی';
  const warn = theme.palette.warning.main;
  const errMain = theme.palette.error.main;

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
    <Box
      dir="rtl"
      sx={{
        ...HQ_EMBEDDED_PAGE_SX,
        bgcolor: embeddedInShell ? 'transparent' : alpha(errMain, 0.028),
        ...(embeddedInShell ? { pt: 1.5 } : null),
      }}
    >
      <Stack sx={{ ...HQ_EMBEDDED_STACK_SX, maxWidth: 1200, mx: 'auto' }}>
        {resetReadOnly ? (
          <Alert severity="info">حالت مشاهده — امکان ریست برای نقش فعال شما غیرفعال است.</Alert>
        ) : null}

        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, md: 2.75 },
            borderRadius: 2,
            border: '1px solid',
            borderColor: alpha(warn, 0.45),
            background: `linear-gradient(125deg, ${alpha(warn, 0.18)} 0%, ${alpha(errMain, 0.07)} 42%, ${alpha(
              theme.palette.background.paper,
              1,
            )} 100%)`,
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
                ریست فرآیند مجوز دوره کارآموزی
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                فهرست نمونه‌های فعال «{flowTitle}» — حذف فلو در flow-runtime و پاک‌سازی ردیف دامنه
              </Typography>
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
                label="سال تحصیلی (اختیاری)"
                size="small"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="همه سال‌ها"
                helperText="خالی = همه پرونده‌ها (پیشنهاد برای ریست کامل)"
                sx={{ minWidth: 160 }}
              />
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
                label="کد مدرسه (local_id)"
                size="small"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder="مثلاً ۱۲۳۴۵۶۷۸"
                sx={{ minWidth: 180, flex: '1 1 160px' }}
                inputProps={{ dir: 'ltr', style: { textAlign: 'left' } }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyFilters();
                }}
              />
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
            <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={hqWorkflowPrimaryTabsSx(theme)}>
              <Tab label="مجوزهای فعال (نمونهٔ فلو)" />
              <Tab label="پرونده‌های مجوز (مدرسه)" />
            </Tabs>
          </Box>

          <Box sx={{ p: { xs: 1, sm: 2 } }}>
            {tab === 0 ? (
              <>
                <TableContainer sx={{ maxHeight: 560, borderRadius: 1, border: '1px solid', borderColor: 'divider', direction: 'rtl' }}>
                  <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
                    <TableHead>
                      <TableRow>
                        <TableCell>نام فلو</TableCell>
                        <TableCell>عنوان پرونده</TableCell>
                        <TableCell>مدیر / کد ملی</TableCell>
                        <TableCell>نام مدرسه</TableCell>
                        <TableCell>کد مدرسه</TableCell>
                        <TableCell>شیوه اجرای دوره</TableCell>
                        <TableCell>وضعیت</TableCell>
                        <TableCell align="center">عملیات</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {permitRows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8}>
                            <Typography color="text.secondary" align="center" sx={{ py: 2 }}>
                              رکوردی نیست.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        permitRows.map((row) => {
                          const iid = String(row.instance_id ?? '');
                          const schoolCodeDisp = String(row.school_code_display ?? '').trim();
                          const schoolName = String(row.school ?? '').trim();
                          const managerName = String(row.manager_name ?? '').trim();
                          const managerNat = String(row.manager_national_code ?? '').trim();
                          return (
                            <TableRow key={iid} hover>
                              <TableCell>{flowTitle}</TableCell>
                              <TableCell>{String(row.case_title ?? '—')}</TableCell>
                              <TableCell>
                                <Typography variant="body2">{managerName || '—'}</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', direction: 'ltr', display: 'block', textAlign: 'right' }}>
                                  {managerNat ? asciiDigitsToFa(managerNat) : '—'}
                                </Typography>
                              </TableCell>
                              <TableCell>{schoolName || '—'}</TableCell>
                              <TableCell sx={{ fontFamily: 'monospace', direction: 'ltr', textAlign: 'right' }}>
                                {schoolCodeDisp ? asciiDigitsToFa(schoolCodeDisp) : '—'}
                              </TableCell>
                              <TableCell>{internshipPeriodLocationFa(row.period_type, row.location_scope, row.course_route)}</TableCell>
                              <TableCell>
                                <Chip size="small" label={internshipPermitStatusFa(String(row.status ?? ''))} variant="outlined" />
                              </TableCell>
                              <TableCell align="center">
                                <Tooltip title={`شناسه نمونه: ${iid}`} arrow>
                                  <Button
                                    size="small"
                                    color="error"
                                    variant="contained"
                                    disableElevation
                                    disabled={!!busyId || !resetCanWrite}
                                    onClick={() => void onResetPermit(iid)}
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
                  count={permitTotal}
                  page={permitPage}
                  onPageChange={(_, p) => setPermitPage(p)}
                  rowsPerPage={HQ_INTERNSHIP_RESET_PAGE_SIZE}
                  rowsPerPageOptions={[HQ_INTERNSHIP_RESET_PAGE_SIZE]}
                  labelRowsPerPage="تعداد در صفحه"
                  labelDisplayedRows={({ from, to, count }) =>
                    `${from.toLocaleString('fa-IR')}–${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
                  }
                  sx={{ direction: 'ltr' }}
                />
              </>
            ) : (
              <>
                <TableContainer sx={{ maxHeight: 560, borderRadius: 1, border: '1px solid', borderColor: 'divider', direction: 'rtl' }}>
                  <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
                    <TableHead>
                      <TableRow>
                        <TableCell>عنوان پرونده</TableCell>
                        <TableCell>مدیر / کد ملی</TableCell>
                        <TableCell>نام مدرسه</TableCell>
                        <TableCell>کد مدرسه</TableCell>
                        <TableCell>سال</TableCell>
                        <TableCell>مجوزهای فعال</TableCell>
                        <TableCell>وضعیت</TableCell>
                        <TableCell align="center">عملیات</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {caseRows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8}>
                            <Typography color="text.secondary" align="center" sx={{ py: 2 }}>
                              رکوردی نیست.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        caseRows.map((row) => {
                          const cid = String(row.case_id ?? '');
                          const code = String(row.school_code_display ?? '').trim();
                          return (
                            <TableRow key={cid} hover>
                              <TableCell>{String(row.case_title ?? '—')}</TableCell>
                              <TableCell>
                                <Typography variant="body2">{String(row.manager_name ?? '—')}</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', direction: 'ltr', display: 'block', textAlign: 'right' }}>
                                  {String(row.manager_national_code ?? '').trim()
                                    ? asciiDigitsToFa(String(row.manager_national_code))
                                    : '—'}
                                </Typography>
                              </TableCell>
                              <TableCell>{String(row.school ?? '—')}</TableCell>
                              <TableCell sx={{ fontFamily: 'monospace', direction: 'ltr', textAlign: 'right' }}>
                                {code ? asciiDigitsToFa(code) : '—'}
                              </TableCell>
                              <TableCell>{String(row.academic_year ?? '—')}</TableCell>
                              <TableCell>{String(row.active_permit_count ?? '0')}</TableCell>
                              <TableCell>
                                <Chip size="small" label={internshipCaseStatusFa(String(row.status ?? ''))} variant="outlined" />
                              </TableCell>
                              <TableCell align="center">
                                <Tooltip title={`شناسه پرونده: ${cid}`} arrow>
                                  <Button
                                    size="small"
                                    color="error"
                                    variant="contained"
                                    disableElevation
                                    disabled={!!busyId || !resetCanWrite}
                                    onClick={() => void onResetCase(cid)}
                                    startIcon={<DangerousOutlinedIcon sx={{ fontSize: 18 }} />}
                                  >
                                    ریست پرونده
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
                  count={caseTotal}
                  page={casePage}
                  onPageChange={(_, p) => setCasePage(p)}
                  rowsPerPage={HQ_INTERNSHIP_RESET_PAGE_SIZE}
                  rowsPerPageOptions={[HQ_INTERNSHIP_RESET_PAGE_SIZE]}
                  labelRowsPerPage="تعداد در صفحه"
                  labelDisplayedRows={({ from, to, count }) =>
                    `${from.toLocaleString('fa-IR')}–${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
                  }
                  sx={{ direction: 'ltr' }}
                />
              </>
            )}

            <Divider sx={{ mt: 2 }} />
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5, lineHeight: 1.65 }}>
              جستجو با «کد مدرسه» روی local_id ذخیره‌شده در form_data و نام مدرسه انجام می‌شود. هر صفحه حداکثر{' '}
              {HQ_INTERNSHIP_RESET_PAGE_SIZE.toLocaleString('fa-IR')} ردیف.
            </Typography>
          </Box>
        </Paper>
      </Stack>
    </Box>
  );
}
