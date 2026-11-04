import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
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
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import SearchIcon from '@mui/icons-material/Search';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  fetchInternshipLocationMonitoringCases,
  fetchInternshipLocationMonitoringDetail,
  fetchInternshipLocationMonitoringTimeline,
  lookupInternshipLocationByNationalId,
  locationRegistrationStatusFa,
  type InternshipLocationMonitoringCaseRow,
  type InternshipLocationMonitoringCaseDetail,
  type InternshipLocationMonitoringTimelineData,
  type InternshipMonitoringLookupOutcome,
} from '../../api/monitoring';
import { openInternshipLocationPrint } from '../../api/internship';
import {
  fetchPublishedFlowSpecMeta,
  LOCATION_FLOW_SPEC_FALLBACK,
  LOCATION_REGISTRATION_FLOW_KEY,
} from '../../api/flowRuntime';
import { InternshipLocationFlowTimelinePanel } from '../../components/InternshipLocationFlowTimelinePanel';
import type { LocationWorkflowDetail } from '../../utils/internshipLocationMonitoringApprovalModel';
import { formatPersianDateTime, toPersianDigits } from '../../utils/persianDigits';
import { monitoringCasesTableColSx, hqMonitoringCasesTableSx, monitoringTableContainerSx } from '../hq/hqWorkflowUiStyles';
import { internshipConsentSummary } from '../../utils/internshipConsentFileUrl';

function nationalIdDigitsOnly(raw: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of raw) {
    const i = fa.indexOf(ch);
    if (i >= 0) out += String(i);
    else if (ch >= '0' && ch <= '9') out += ch;
  }
  return out;
}

function shortenTerritoryLabel(value: string): string {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  return raw
    .replace(/^اداره\s*کل\s*آموزش\s*و\s*پرورش\s*استان\s*/u, 'استان ')
    .replace(/^اداره\s*آموزش\s*و\s*پرورش\s*/u, '')
    .trim();
}

const LOCATION_FLOW_KEY = LOCATION_REGISTRATION_FLOW_KEY;

function timelineToDetail(tl: InternshipLocationMonitoringTimelineData): LocationWorkflowDetail {
  return {
    registrationId: tl.registrationId,
    flowKey: tl.flowKey,
    status: tl.status,
    summary: tl.summary,
    events: (tl.history || []).map((h) => ({
      id: h.id,
      action: h.action,
      actionFa: h.actionFa,
      actorUserId: h.actorId,
      actorRole: h.actorRole,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      comment: h.comment,
      createdAt: h.createdAt,
    })),
  };
}

type SortKey = 'updatedAt' | 'status' | 'studentName';

export function LocationMonitoringCasesPanel({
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

  const [lookupInput, setLookupInput] = useState('');
  const [lookupRows, setLookupRows] = useState<InternshipLocationMonitoringCaseRow[] | null>(null);
  const [lookupOutcome, setLookupOutcome] = useState<InternshipMonitoringLookupOutcome | null>(null);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [tlOpen, setTlOpen] = useState(false);
  const [tlDetail, setTlDetail] = useState<LocationWorkflowDetail | null>(null);
  const [tlErr, setTlErr] = useState<string | null>(null);
  const [tlLoading, setTlLoading] = useState(false);
  const [tlFlowDefName, setTlFlowDefName] = useState('');
  const [tlFlowSpecLoading, setTlFlowSpecLoading] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [caseDetail, setCaseDetail] = useState<InternshipLocationMonitoringCaseDetail | null>(null);

  const casesQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'locationCases',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
      page,
      pageSize,
      tableStatusFilter,
    ],
    queryFn: () =>
      fetchInternshipLocationMonitoringCases({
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
      return mul * String(a.studentName).localeCompare(String(b.studentName), 'fa');
    });
    return copy;
  }, [rows, orderBy, order]);

  const displayRows = lookupRows ?? sortedRows;

  const runNationalIdLookup = async () => {
    const nid = nationalIdDigitsOnly(lookupInput);
    if (nid.length !== 10) {
      setLookupErr('کد ملی باید ۱۰ رقم باشد');
      return;
    }
    setLookupLoading(true);
    setLookupErr(null);
    setLookupRows(null);
    try {
      const res = await lookupInternshipLocationByNationalId({ nationalId: nid, ...geo });
      setLookupRows(res.items);
      setLookupOutcome(res.outcome);
      setLookupMessage(res.message ?? null);
    } catch (e) {
      setLookupErr(e instanceof Error ? e.message : 'خطا در جستجو');
    } finally {
      setLookupLoading(false);
    }
  };

  const openTimeline = async (row: InternshipLocationMonitoringCaseRow) => {
    setTlOpen(true);
    setTlDetail(null);
    setTlErr(null);
    setTlLoading(true);
    setTlFlowSpecLoading(true);
    setTlFlowDefName('');
    try {
      const tl = await fetchInternshipLocationMonitoringTimeline(row.registrationId);
      setTlDetail(timelineToDetail(tl));
      try {
        const flowKey = tl.flowKey || LOCATION_FLOW_KEY;
        const meta = await fetchPublishedFlowSpecMeta(flowKey, LOCATION_FLOW_SPEC_FALLBACK);
        setTlFlowDefName(meta.name || LOCATION_FLOW_SPEC_FALLBACK.name);
      } catch {
        setTlFlowDefName(LOCATION_FLOW_SPEC_FALLBACK.name);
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

  const openCaseDetail = async (registrationId: string) => {
    setDetailOpen(true);
    setCaseDetail(null);
    setDetailErr(null);
    setDetailLoading(true);
    try {
      const detail = await fetchInternshipLocationMonitoringDetail(registrationId);
      setCaseDetail(detail);
    } catch (e) {
      setDetailErr(e instanceof Error ? e.message : 'خطا در بارگذاری جزئیات پرونده');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSort = (key: SortKey) => {
    if (orderBy === key) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setOrderBy(key);
      setOrder('desc');
    }
  };

  const listErr = casesQuery.error instanceof Error ? casesQuery.error.message : null;

  return (
    <Box sx={{ p: 2 }}>
      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={800} gutterBottom>
          جستجوی سریع با کد ملی هنرجو
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
          <TextField
            size="small"
            label="کد ملی هنرجو"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void runNationalIdLookup()}
            inputProps={{ dir: 'ltr', style: { textAlign: 'right' } }}
            sx={{ minWidth: 200, flex: 1 }}
          />
          <Button variant="contained" startIcon={<SearchIcon />} onClick={() => void runNationalIdLookup()} disabled={lookupLoading}>
            جستجو
          </Button>
          {lookupRows && (
            <Button size="small" onClick={() => { setLookupRows(null); setLookupOutcome(null); setLookupMessage(null); }}>
              پاک کردن نتیجه
            </Button>
          )}
        </Stack>
        {lookupLoading && <LinearProgress sx={{ mt: 1 }} />}
        {lookupErr && <Alert severity="error" sx={{ mt: 1 }}>{lookupErr}</Alert>}
        {lookupOutcome && lookupOutcome !== 'found' && (
          <Alert severity={lookupOutcome === 'outside_scope' ? 'warning' : 'info'} sx={{ mt: 1 }}>
            {lookupMessage || (lookupOutcome === 'not_found' ? 'درخواستی یافت نشد' : 'خارج از محدوده')}
          </Alert>
        )}
      </Paper>

      {!lookupRows && (
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mb: 1.5 }}>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>وضعیت</InputLabel>
            <Select label="وضعیت" value={tableStatusFilter} onChange={(e) => { setTableStatusFilter(e.target.value); setPage(0); }}>
              <MenuItem value="">همه</MenuItem>
              {['draft', 'submitted', 'returned', 'approved', 'rejected'].map((st) => (
                <MenuItem key={st} value={st}>{locationRegistrationStatusFa(st)}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      )}

      {listErr && <Alert severity="error" sx={{ mb: 1 }}>{listErr}</Alert>}
      {casesQuery.isFetching && <LinearProgress sx={{ mb: 1 }} />}

      <TableContainer sx={monitoringTableContainerSx()}>
        <Table size="small" stickyHeader sx={hqMonitoringCasesTableSx(theme)}>
          <TableHead>
            <TableRow>
              <TableCell sortDirection={orderBy === 'studentName' ? order : false}>
                <TableSortLabel active={orderBy === 'studentName'} direction={orderBy === 'studentName' ? order : 'asc'} onClick={() => handleSort('studentName')}>
                  هنرجو
                </TableSortLabel>
              </TableCell>
              <TableCell>کد ملی</TableCell>
              <TableCell>استان</TableCell>
              <TableCell>منطقه</TableCell>
              <TableCell>مدرسه</TableCell>
              <TableCell>محل کارورزی</TableCell>
              <TableCell>رشته / پایه</TableCell>
              <TableCell sortDirection={orderBy === 'status' ? order : false}>
                <TableSortLabel active={orderBy === 'status'} direction={orderBy === 'status' ? order : 'asc'} onClick={() => handleSort('status')}>
                  وضعیت
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={orderBy === 'updatedAt' ? order : false}>
                <TableSortLabel active={orderBy === 'updatedAt'} direction={orderBy === 'updatedAt' ? order : 'asc'} onClick={() => handleSort('updatedAt')}>
                  بروزرسانی
                </TableSortLabel>
              </TableCell>
              <TableCell align="center">عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {displayRows.map((r) => (
              <TableRow key={r.registrationId} hover>
                <TableCell>{r.studentName}</TableCell>
                <TableCell>{r.nationalId ? toPersianDigits(r.nationalId) : '—'}</TableCell>
                <TableCell>{shortenTerritoryLabel(r.province)}</TableCell>
                <TableCell>{shortenTerritoryLabel(r.region)}</TableCell>
                <TableCell>{r.schoolName || '—'}</TableCell>
                <TableCell>{r.orgName || '—'}</TableCell>
                <TableCell>
                  {[r.major ? toPersianDigits(r.major) : null, r.grade ? `پایه ${toPersianDigits(r.grade)}` : null].filter(Boolean).join(' · ') || '—'}
                </TableCell>
                <TableCell>
                  <Chip size="small" variant="outlined" label={locationRegistrationStatusFa(r.status)} />
                </TableCell>
                <TableCell sx={monitoringCasesTableColSx.date}>{formatPersianDateTime(r.updatedAt)}</TableCell>
                <TableCell align="center">
                  <Stack direction="row" spacing={0.5} justifyContent="center">
                    <Tooltip title="مشاهده پرونده">
                      <IconButton size="small" onClick={() => void openCaseDetail(r.registrationId)}>
                        <VisibilityOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="گردش کار">
                      <IconButton size="small" onClick={() => void openTimeline(r)}>
                        <TimelineOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {r.status === 'approved' && (
                      <Tooltip title="رسید تایید">
                        <IconButton size="small" onClick={() => openInternshipLocationPrint(r.registrationId)}>
                          <PrintOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!displayRows.length && !casesQuery.isLoading && (
              <TableRow>
                <TableCell colSpan={10} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>درخواستی یافت نشد</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {!lookupRows && (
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
      )}

      {tlOpen && (
        <Dialog
          open={tlOpen}
          onClose={() => setTlOpen(false)}
          maxWidth="lg"
          fullWidth
          scroll="paper"
          PaperProps={{ sx: { borderRadius: 3 } }}
        >
          <Box
            sx={{
              px: 2.5,
              py: 2,
              borderBottom: 1,
              borderColor: 'divider',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              bgcolor: 'action.hover',
            }}
          >
            <Stack direction="row" alignItems="center" gap={1.25}>
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: 2,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TimelineOutlinedIcon />
              </Box>
              <Box>
                <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
                  گردش کار ثبت محل
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  مراحل تایید · تاریخچه اقدامات · وضعیت فعلی
                </Typography>
              </Box>
            </Stack>
            <IconButton onClick={() => setTlOpen(false)} aria-label="بستن">
              <CloseOutlinedIcon />
            </IconButton>
          </Box>
          <DialogContent dividers sx={{ p: 2.5 }}>
            <InternshipLocationFlowTimelinePanel
              detail={tlDetail}
              flowDefName={tlFlowDefName}
              loading={tlLoading}
              flowSpecLoading={tlFlowSpecLoading}
              error={tlErr}
              variant="timelineOnly"
              embedded
            />
          </DialogContent>
        </Dialog>
      )}

      {detailOpen && (
        <Dialog
          open={detailOpen}
          onClose={() => setDetailOpen(false)}
          maxWidth="md"
          fullWidth
          scroll="paper"
          PaperProps={{ sx: { borderRadius: 3 } }}
        >
          <Box
            sx={{
              px: 2.5,
              py: 2,
              borderBottom: 1,
              borderColor: 'divider',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              bgcolor: 'action.hover',
            }}
          >
            <Box>
              <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
                جزئیات ثبت محل کارورزی
              </Typography>
              <Typography variant="caption" color="text.secondary">
                اطلاعات پرونده · رضایت‌نامه · وضعیت
              </Typography>
            </Box>
            <IconButton onClick={() => setDetailOpen(false)} aria-label="بستن">
              <CloseOutlinedIcon />
            </IconButton>
          </Box>
          <DialogContent dividers sx={{ p: 2.5 }}>
            {detailLoading && <LinearProgress sx={{ mb: 2 }} />}
            {detailErr && <Alert severity="error">{detailErr}</Alert>}
            {caseDetail && (
              <Stack spacing={2}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={800} gutterBottom>
                    اطلاعات هنرجو
                  </Typography>
                  <Stack spacing={0.75}>
                    <Typography variant="body2"><strong>نام:</strong> {caseDetail.studentName || '—'}</Typography>
                    <Typography variant="body2"><strong>مدرسه:</strong> {caseDetail.school || '—'}</Typography>
                    <Typography variant="body2"><strong>محل کارورزی:</strong> {caseDetail.orgName || '—'}</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                      <Typography variant="body2" component="span">
                        <strong>وضعیت:</strong>
                      </Typography>
                      <Chip size="small" variant="outlined" label={locationRegistrationStatusFa(caseDetail.status)} />
                    </Box>
                  </Stack>
                </Paper>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={800} gutterBottom>
                    رضایت‌نامه
                  </Typography>
                  {(() => {
                    const consent = internshipConsentSummary(caseDetail.formData);
                    return (
                      <>
                        <Typography variant="body2">{consent.label}</Typography>
                        {consent.url ? (
                          <Button
                            size="small"
                            variant="outlined"
                            sx={{ mt: 1 }}
                            href={consent.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            مشاهده فایل
                          </Button>
                        ) : consent.label !== 'بارگذاری نشده' ? (
                          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                            فایل در سامانه ثبت شده؛ لینک مستقیم در دادهٔ پرونده موجود نیست.
                          </Typography>
                        ) : null}
                      </>
                    );
                  })()}
                </Paper>
              </Stack>
            )}
          </DialogContent>
        </Dialog>
      )}
    </Box>
  );
}
