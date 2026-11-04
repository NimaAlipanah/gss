import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Chip,
  Dialog,
  DialogContent,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  fetchGradeCertificateMonitoringCases,
  fetchGradeCertificateMonitoringDetail,
  fetchGradeCertificateMonitoringTimeline,
  type GradeCertificateMonitoringCaseRow,
  type GradeCertificateMonitoringDetail,
} from '../../api/studentCertificates';
import { fetchPublishedFlowSpecMeta } from '../../api/flowRuntime';
import { InternshipGradeFlowTimelinePanel } from '../../components/InternshipGradeFlowTimelinePanel';
import {
  timelineApiToGradeDetail,
  type GradeWorkflowDetail,
} from '../../utils/internshipGradeWorkflowTimelineModel';
import { formatPersianDateTime, toPersianDigits } from '../../utils/persianDigits';
import { hqMonitoringCasesTableSx, monitoringCasesTableColSx, monitoringTableContainerSx } from './hqWorkflowUiStyles';

function shortenTerritoryLabel(value: string): string {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  return raw
    .replace(/^اداره\s*کل\s*آموزش\s*و\s*پرورش\s*استان\s*/u, 'استان ')
    .replace(/^اداره\s*آموزش\s*و\s*پرورش\s*/u, '')
    .trim();
}

function workflowStatusFa(status: string): string {
  const map: Record<string, string> = {
    manager_approved: 'تأیید نهایی مدیر',
    submitted: 'ارسال‌شده',
    draft: 'پیش‌نویس',
  };
  return map[String(status || '').trim()] || status || '—';
}

function passStatusFa(status: string | null | undefined): string {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'pass') return 'قبول';
  if (s === 'fail') return 'رد';
  return '—';
}

type SortKey = 'updatedAt' | 'className' | 'certificateCount';

export function GradeCertificateMonitoringCasesPanel({
  geo,
  enabled,
}: {
  geo: { provincePath?: string; regionPath?: string; schoolKey?: string };
  enabled: boolean;
}) {
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [orderBy, setOrderBy] = useState<SortKey>('updatedAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [caseDetailView, setCaseDetailView] = useState<GradeCertificateMonitoringDetail | null>(null);

  const [tlOpen, setTlOpen] = useState(false);
  const [tlSeed, setTlSeed] = useState<GradeCertificateMonitoringCaseRow | null>(null);
  const [tlDetail, setTlDetail] = useState<GradeWorkflowDetail | null>(null);
  const [tlErr, setTlErr] = useState<string | null>(null);
  const [tlLoading, setTlLoading] = useState(false);
  const [tlFlowDefName, setTlFlowDefName] = useState('');
  const [tlFlowSpecLoading, setTlFlowSpecLoading] = useState(false);

  const casesQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'gradeCertificateCases',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
      page,
      pageSize,
    ],
    queryFn: () =>
      fetchGradeCertificateMonitoringCases({
        page: page + 1,
        pageSize,
        ...geo,
      }),
    staleTime: 20_000,
    placeholderData: keepPreviousData,
    enabled,
  });

  const rows = casesQuery.data?.items ?? [];
  const total = casesQuery.data?.total ?? 0;

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    const mul = order === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      if (orderBy === 'updatedAt') return mul * String(a.updatedAt).localeCompare(String(b.updatedAt));
      if (orderBy === 'certificateCount') return mul * (a.certificateCount - b.certificateCount);
      return mul * String(a.className).localeCompare(String(b.className), 'fa');
    });
    return copy;
  }, [rows, orderBy, order]);

  const handleSort = (key: SortKey) => {
    if (orderBy === key) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setOrderBy(key);
      setOrder('desc');
    }
  };

  const openTimeline = async (row: GradeCertificateMonitoringCaseRow) => {
    const operationalClassId = String(row.operationalClassId ?? '').trim();
    setTlSeed(row);
    setTlOpen(true);
    setTlDetail(null);
    setTlErr(null);
    setTlFlowDefName('');
    if (!operationalClassId) {
      setTlLoading(false);
      setTlFlowSpecLoading(false);
      setTlErr('شناسه کلاس یافت نشد');
      return;
    }

    setTlLoading(true);
    setTlFlowSpecLoading(true);
    try {
      const data = await fetchGradeCertificateMonitoringTimeline(operationalClassId);
      setTlDetail(timelineApiToGradeDetail(data, row));
      try {
        const meta = await fetchPublishedFlowSpecMeta(data.flowKey || 'internship.grade.submission.v1');
        setTlFlowDefName(meta.name);
      } catch {
        setTlFlowDefName('ثبت نمره شایستگی کارورزی');
      } finally {
        setTlFlowSpecLoading(false);
      }
    } catch (e) {
      setTlErr(e instanceof Error ? e.message : 'خطا در بارگذاری گردش کار');
      setTlFlowSpecLoading(false);
    } finally {
      setTlLoading(false);
    }
  };

  const openCaseDetail = async (row: GradeCertificateMonitoringCaseRow) => {
    const operationalClassId = String(row.operationalClassId ?? '').trim();
    setDetailOpen(true);
    setCaseDetailView(null);
    setDetailErr(null);
    if (!operationalClassId) {
      setDetailErr('شناسه کلاس موجود نیست');
      return;
    }
    setDetailLoading(true);
    try {
      const detail = await fetchGradeCertificateMonitoringDetail(operationalClassId);
      setCaseDetailView(detail);
    } catch (e) {
      setDetailErr(e instanceof Error ? e.message : 'خطا در بارگذاری جزئیات کلاس');
    } finally {
      setDetailLoading(false);
    }
  };

  const listErr = casesQuery.error instanceof Error ? casesQuery.error.message : null;

  return (
    <Box sx={{ p: 2 }}>
      {casesQuery.isFetching && !casesQuery.isLoading ? <LinearProgress sx={{ mb: 1 }} /> : null}
      {listErr ? (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          {listErr}
        </Alert>
      ) : null}

      <TableContainer component={Paper} variant="outlined" sx={monitoringTableContainerSx}>
        <Table size="small" sx={hqMonitoringCasesTableSx(theme)}>
          <TableHead>
            <TableRow>
              <TableCell sx={monitoringCasesTableColSx.title}>
                <TableSortLabel
                  active={orderBy === 'className'}
                  direction={orderBy === 'className' ? order : 'desc'}
                  onClick={() => handleSort('className')}
                >
                  کلاس
                </TableSortLabel>
              </TableCell>
              <TableCell>مدرسه</TableCell>
              <TableCell>استان / منطقه</TableCell>
              <TableCell align="center">هنرجو</TableCell>
              <TableCell align="center">قبول</TableCell>
              <TableCell align="center">
                <TableSortLabel
                  active={orderBy === 'certificateCount'}
                  direction={orderBy === 'certificateCount' ? order : 'desc'}
                  onClick={() => handleSort('certificateCount')}
                >
                  گواهی
                </TableSortLabel>
              </TableCell>
              <TableCell>وضعیت نمرات</TableCell>
              <TableCell align="center">جزئیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sortedRows.map((row) => (
              <TableRow key={row.operationalClassId} hover>
                <TableCell sx={monitoringCasesTableColSx.title}>{row.className}</TableCell>
                <TableCell>{row.schoolName}</TableCell>
                <TableCell>
                  {shortenTerritoryLabel(row.province)} / {shortenTerritoryLabel(row.region)}
                </TableCell>
                <TableCell align="center">{toPersianDigits(row.studentCount)}</TableCell>
                <TableCell align="center">{toPersianDigits(row.passCount)}</TableCell>
                <TableCell align="center">
                  {toPersianDigits(row.certificateCount)} / {toPersianDigits(row.passCount)}
                </TableCell>
                <TableCell>
                  <Chip size="small" variant="outlined" label={workflowStatusFa(row.workflowStatus)} />
                </TableCell>
                <TableCell align="center">
                  <Stack direction="row" spacing={0.5} justifyContent="center">
                    <Tooltip title="مشاهده نمرات و گواهی‌ها">
                      <IconButton size="small" onClick={() => void openCaseDetail(row)}>
                        <VisibilityOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="گردش کار ثبت نمره">
                      <IconButton size="small" onClick={() => void openTimeline(row)}>
                        <TimelineOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!sortedRows.length && !casesQuery.isLoading ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                    پرونده‌ای در محدوده انتخاب‌شده یافت نشد.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={total}
        page={page}
        onPageChange={(_, p) => setPage(p)}
        rowsPerPage={pageSize}
        onRowsPerPageChange={(e) => {
          setPageSize(parseInt(e.target.value, 10));
          setPage(0);
        }}
        rowsPerPageOptions={[10, 20, 50]}
        labelRowsPerPage="تعداد در صفحه:"
        labelDisplayedRows={({ from, to, count }) =>
          `${from.toLocaleString('fa-IR')}–${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
        }
      />

      <Dialog open={tlOpen} onClose={() => setTlOpen(false)} maxWidth="lg" fullWidth scroll="paper" PaperProps={{ sx: { borderRadius: 3 } }}>
        <Box sx={{ px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: 'action.hover' }}>
          <Stack direction="row" alignItems="center" gap={1.25}>
            <Paper elevation={0} sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: 'primary.main', color: 'primary.contrastText', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TimelineOutlinedIcon />
            </Paper>
            <Box>
              <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
                گردش کار ثبت نمره
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {tlSeed?.className ? `کلاس «${tlSeed.className}»` : 'مسیر ثبت نمره تا تأیید نهایی'}
                {tlSeed?.schoolName ? ` · ${tlSeed.schoolName}` : ''}
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={() => setTlOpen(false)} aria-label="بستن">
            <CloseOutlinedIcon />
          </IconButton>
        </Box>
        <DialogContent dividers sx={{ p: 2.5 }}>
          <InternshipGradeFlowTimelinePanel
            detail={tlDetail}
            flowDefName={tlFlowDefName}
            loading={tlLoading}
            flowSpecLoading={tlFlowSpecLoading}
            error={tlErr}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="lg" fullWidth scroll="paper">
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, pt: 1.5 }}>
          <Typography variant="h6" fontWeight={800}>
            جزئیات نمرات و گواهی
          </Typography>
          <IconButton onClick={() => setDetailOpen(false)}>
            <CloseOutlinedIcon />
          </IconButton>
        </Stack>
        <DialogContent dividers>
          {detailLoading ? (
            <Stack alignItems="center" py={6}>
              <LinearProgress sx={{ width: '100%', maxWidth: 320 }} />
            </Stack>
          ) : detailErr ? (
            <Alert severity="error">{detailErr}</Alert>
          ) : caseDetailView ? (
            <Stack spacing={2}>
              <Box>
                <Typography fontWeight={800}>{caseDetailView.className}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {caseDetailView.schoolName} — {shortenTerritoryLabel(caseDetailView.province)} /{' '}
                  {shortenTerritoryLabel(caseDetailView.region)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {caseDetailView.major} — پایه {caseDetailView.grade}
                </Typography>
              </Box>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>نام هنرجو</TableCell>
                      <TableCell align="center">نمره نهایی</TableCell>
                      <TableCell align="center">قبولی</TableCell>
                      <TableCell>شماره گواهی</TableCell>
                      <TableCell>تاریخ صدور</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {caseDetailView.students.map((s) => (
                      <TableRow key={s.studentUserId} hover>
                        <TableCell>{s.studentName}</TableCell>
                        <TableCell align="center">
                          {s.finalScore != null ? toPersianDigits(Number(s.finalScore).toFixed(1)) : '—'}
                        </TableCell>
                        <TableCell align="center">{passStatusFa(s.passStatus)}</TableCell>
                        <TableCell>
                          {s.certificate ? toPersianDigits(s.certificate.certificateNumber) : 'صادر نشده'}
                        </TableCell>
                        <TableCell>
                          {s.certificate ? formatPersianDateTime(s.certificate.issuedAt) : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          ) : null}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
