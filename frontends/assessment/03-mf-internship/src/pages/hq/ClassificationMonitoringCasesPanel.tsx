import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Chip,
  Dialog,
  DialogContent,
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
  TableSortLabel,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  fetchInternshipClassificationMonitoringCases,
  fetchInternshipClassificationMonitoringDetail,
  fetchInternshipMonitoringCaseDetail,
  fetchInternshipMonitoringFlowTimeline,
  type InternshipClassificationMonitoringCaseDetail,
  type InternshipClassificationMonitoringCaseRow,
  type InternshipMonitoringCaseDetail,
  type InternshipMonitoringFlowTimelineData,
} from '../../api/monitoring';
import { fetchPublishedFlowSpecMeta } from '../../api/flowRuntime';
import { InternshipClassificationFlowTimelinePanel } from '../../components/InternshipClassificationFlowTimelinePanel';
import { InternshipClassificationMonitoringDetailPanel } from '../../components/InternshipClassificationMonitoringDetailPanel';
import { classificationNodeFa } from '../../utils/internshipClassificationMonitoringTimelineModel';
import { formatPersianDateTime, toPersianDigits } from '../../utils/persianDigits';
import { internshipClassificationStatusFa, internshipPeriodLocationFa } from '../../utils/internshipResetLabels';
import { monitoringCasesTableColSx, hqMonitoringCasesTableSx, monitoringTableContainerSx } from './hqWorkflowUiStyles';

function shortenTerritoryLabel(value: string): string {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  return raw
    .replace(/^اداره\s*کل\s*آموزش\s*و\s*پرورش\s*استان\s*/u, 'استان ')
    .replace(/^اداره\s*آموزش\s*و\s*پرورش\s*/u, '')
    .trim();
}

type SortKey = 'updatedAt' | 'status' | 'className';

export function ClassificationMonitoringCasesPanel({
  geo,
  enabled,
}: {
  geo: { provincePath?: string; regionPath?: string; schoolKey?: string };
  enabled: boolean;
}) {
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [tableStatusFilter, setTableStatusFilter] = useState('');
  const [orderBy, setOrderBy] = useState<SortKey>('updatedAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const [tlOpen, setTlOpen] = useState(false);
  const [tlSeed, setTlSeed] = useState<InternshipClassificationMonitoringCaseRow | null>(null);
  const [tlData, setTlData] = useState<InternshipMonitoringFlowTimelineData | null>(null);
  const [tlCaseDetail, setTlCaseDetail] = useState<InternshipMonitoringCaseDetail | null>(null);
  const [tlErr, setTlErr] = useState<string | null>(null);
  const [tlLoading, setTlLoading] = useState(false);
  const [tlFlowDefName, setTlFlowDefName] = useState('');
  const [tlFlowSpecLoading, setTlFlowSpecLoading] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [caseDetailView, setCaseDetailView] = useState<InternshipClassificationMonitoringCaseDetail | null>(null);

  const casesQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'classificationCases',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
      page,
      pageSize,
      tableStatusFilter,
    ],
    queryFn: () =>
      fetchInternshipClassificationMonitoringCases({
        page: page + 1,
        pageSize,
        ...geo,
        status: tableStatusFilter || undefined,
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
      if (orderBy === 'status') return mul * String(a.status).localeCompare(String(b.status));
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

  const openTimeline = async (row: InternshipClassificationMonitoringCaseRow) => {
    const instanceId = String(row.flowInstanceId ?? '').trim();
    setTlSeed(row);
    setTlOpen(true);
    setTlData(null);
    setTlCaseDetail(null);
    setTlErr(null);
    setTlFlowDefName('');

    if (!instanceId) {
      setTlLoading(false);
      setTlFlowSpecLoading(false);
      setTlErr(null);
      return;
    }

    setTlLoading(true);
    setTlFlowSpecLoading(true);
    try {
      const [tl, detail] = await Promise.all([
        fetchInternshipMonitoringFlowTimeline(instanceId),
        fetchInternshipMonitoringCaseDetail(instanceId),
      ]);
      setTlData(tl);
      setTlCaseDetail(detail);
      try {
        const flowKey = tl.flowKey || row.flowKey;
        const meta = await fetchPublishedFlowSpecMeta(flowKey);
        setTlFlowDefName(meta.name);
      } catch {
        setTlFlowDefName('');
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

  const openCaseDetail = async (row: InternshipClassificationMonitoringCaseRow) => {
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
      const detail = await fetchInternshipClassificationMonitoringDetail(operationalClassId);
      setCaseDetailView(detail);
    } catch (e) {
      setDetailErr(e instanceof Error ? e.message : 'خطا در بارگذاری جزئیات پرونده');
    } finally {
      setDetailLoading(false);
    }
  };

  const listErr = casesQuery.error instanceof Error ? casesQuery.error.message : null;

  return (
    <Box sx={{ p: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mb: 1.5 }}>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>وضعیت</InputLabel>
          <Select label="وضعیت" value={tableStatusFilter} onChange={(e) => { setTableStatusFilter(e.target.value); setPage(0); }}>
            <MenuItem value="">همه</MenuItem>
            {['draft', 'classification_complete', 'ready_for_staff', 'supervisor_assigned', 'class_created', 'course_selected'].map((st) => (
              <MenuItem key={st} value={st}>{internshipClassificationStatusFa(st)}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      {listErr && <Alert severity="error" sx={{ mb: 1 }}>{listErr}</Alert>}
      {casesQuery.isFetching && <LinearProgress sx={{ mb: 1 }} />}

      <TableContainer sx={monitoringTableContainerSx()}>
        <Table size="small" stickyHeader sx={hqMonitoringCasesTableSx(theme)}>
          <TableHead>
            <TableRow>
              <TableCell sortDirection={orderBy === 'className' ? order : false}>
                <TableSortLabel active={orderBy === 'className'} direction={orderBy === 'className' ? order : 'asc'} onClick={() => handleSort('className')}>
                  کلاس
                </TableSortLabel>
              </TableCell>
              <TableCell>مدرسه</TableCell>
              <TableCell>استان</TableCell>
              <TableCell>منطقه</TableCell>
              <TableCell align="center">هنرجو</TableCell>
              <TableCell>دوره</TableCell>
              <TableCell sortDirection={orderBy === 'status' ? order : false}>
                <TableSortLabel active={orderBy === 'status'} direction={orderBy === 'status' ? order : 'asc'} onClick={() => handleSort('status')}>
                  وضعیت
                </TableSortLabel>
              </TableCell>
              <TableCell>مرحله فلو</TableCell>
              <TableCell sortDirection={orderBy === 'updatedAt' ? order : false}>
                <TableSortLabel active={orderBy === 'updatedAt'} direction={orderBy === 'updatedAt' ? order : 'asc'} onClick={() => handleSort('updatedAt')}>
                  بروزرسانی
                </TableSortLabel>
              </TableCell>
              <TableCell align="center">عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sortedRows.map((r) => (
              <TableRow key={r.operationalClassId} hover>
                <TableCell>{r.className || '—'}</TableCell>
                <TableCell sx={monitoringCasesTableColSx.schoolName}>{r.schoolName || '—'}</TableCell>
                <TableCell sx={monitoringCasesTableColSx.territory}>{shortenTerritoryLabel(r.province)}</TableCell>
                <TableCell sx={monitoringCasesTableColSx.territory}>{shortenTerritoryLabel(r.region)}</TableCell>
                <TableCell align="center">{toPersianDigits(String(r.studentCount))}</TableCell>
                <TableCell sx={monitoringCasesTableColSx.period}>{internshipPeriodLocationFa(r.periodType, r.locationScope)}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={internshipClassificationStatusFa(r.flowBusinessState || r.status)}
                  />
                </TableCell>
                <TableCell>{classificationNodeFa(r.currentNode) || '—'}</TableCell>
                <TableCell sx={monitoringCasesTableColSx.date}>{formatPersianDateTime(r.updatedAt)}</TableCell>
                <TableCell align="center">
                  <Stack direction="row" spacing={0.5} justifyContent="center">
                    <Tooltip title="مشاهده جزئیات کلاس">
                      <IconButton size="small" onClick={() => void openCaseDetail(r)}>
                        <VisibilityOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="گردش کار و اطلاعات پرونده">
                      <IconButton size="small" onClick={() => void openTimeline(r)}>
                        <TimelineOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!sortedRows.length && !casesQuery.isLoading && (
              <TableRow>
                <TableCell colSpan={10} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                    کلاسی یافت نشد
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={total}
        page={page}
        onPageChange={(_, p) => setPage(p)}
        rowsPerPage={pageSize}
        onRowsPerPageChange={(e) => { setPageSize(parseInt(e.target.value, 10)); setPage(0); }}
        rowsPerPageOptions={[10, 20, 50]}
        labelRowsPerPage="تعداد در صفحه:"
      />

      <Dialog open={tlOpen} onClose={() => setTlOpen(false)} maxWidth="lg" fullWidth scroll="paper" PaperProps={{ sx: { borderRadius: 3 } }}>
        <Box sx={{ px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: 'action.hover' }}>
          <Stack direction="row" alignItems="center" gap={1.25}>
            <Paper elevation={0} sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: 'primary.main', color: 'primary.contrastText', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TimelineOutlinedIcon />
            </Paper>
            <Box>
              <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
                گردش کار کلاس‌بندی
              </Typography>
              <Typography variant="caption" color="text.secondary">
                اطلاعات پرونده · مسیر تا تکمیل کلاس‌بندی · تاریخچه رویدادها
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={() => setTlOpen(false)} aria-label="بستن">
            <CloseOutlinedIcon />
          </IconButton>
        </Box>
        <DialogContent dividers sx={{ p: 2.5 }}>
          <InternshipClassificationFlowTimelinePanel
            caseDetail={tlCaseDetail}
            flowData={tlData}
            seedRow={tlSeed}
            flowDefName={tlFlowDefName}
            loading={tlLoading}
            flowSpecLoading={tlFlowSpecLoading}
            error={tlErr}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="lg" fullWidth scroll="paper" PaperProps={{ sx: { borderRadius: 3 } }}>
        <Box sx={{ px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: 'action.hover' }}>
          <Stack direction="row" alignItems="center" gap={1.25}>
            <Paper elevation={0} sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: 'primary.main', color: 'primary.contrastText', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <VisibilityOutlinedIcon />
            </Paper>
            <Box>
              <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
                جزئیات کلاس‌بندی
              </Typography>
              <Typography variant="caption" color="text.secondary">
                مجوز دوره · مربی ناظر · فهرست هنرجویان
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={() => setDetailOpen(false)} aria-label="بستن">
            <CloseOutlinedIcon />
          </IconButton>
        </Box>
        <DialogContent dividers sx={{ p: 2.5 }}>
          <InternshipClassificationMonitoringDetailPanel
            detail={caseDetailView}
            loading={detailLoading}
            error={detailErr}
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
}
