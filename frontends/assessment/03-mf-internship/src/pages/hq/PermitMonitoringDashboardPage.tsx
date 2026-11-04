import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Autocomplete,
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
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import { createFilterOptions } from '@mui/material/Autocomplete';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import { InternshipMonitoringCaseActionsCell } from '../../components/InternshipMonitoringCaseActionsCell';
import { OrganUnitCodeCaption, organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import { orgPathTier } from '../../roles';
import {
  fetchInternshipMonitoringCaseDetail,
  fetchInternshipMonitoringCases,
  fetchInternshipMonitoringFlowTimeline,
  fetchInternshipMonitoringGeoSchools,
  fetchInternshipMonitoringSummary,
  lookupInternshipMonitoringBySchoolCode,
  fetchInternshipMonitoringProcessConfig,
  fetchInternshipClassificationMonitoringSummary,
  fetchInternshipStaffAssignmentMonitoringSummary,
  locationRegistrationStatusFa,
  type InternshipMonitoringCaseRow,
  type InternshipMonitoringFlowTimelineData,
  type InternshipMonitoringLookupOutcome,
  type InternshipMonitoringSummaryData,
  type InternshipMonitoringTerritoryProcess,
} from '../../api/monitoring';
import { FLOW_KEY } from '../../api/config';
import { fetchPublishedFlowSpecMeta } from '../../api/flowRuntime';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { InternshipFlowTimelinePanel } from '../../components/InternshipFlowTimelinePanel';
import { PermitTerritoryTreeView } from '../../components/hq/PermitTerritoryTreeView';
import { LocationMonitoringCasesPanel } from './LocationMonitoringCasesPanel';
import { ClassificationMonitoringCasesPanel } from './ClassificationMonitoringCasesPanel';
import { StaffAssignmentMonitoringCasesPanel } from './StaffAssignmentMonitoringCasesPanel';
import { GradeCertificateMonitoringCasesPanel } from './GradeCertificateMonitoringCasesPanel';
import { fetchGradeCertificateMonitoringSummary } from '../../api/studentCertificates';
import { faFlowNodeLabel } from '../../utils/internshipFlowTimelinePresentation';
import { formatPersianDateTime, toPersianDigits } from '../../utils/persianDigits';
import {
  internshipPermitStatusFa,
  internshipPeriodLocationFa,
} from '../../utils/internshipResetLabels';
import { MAJOR_BRANCHES } from '../../constants';
import {
  hqMonitoringCasesTableSx,
  hqWorkflowCardTopInsetBarSx,
  hqWorkflowPrimaryTabsSx,
  monitoringCasesTableColSx,
  monitoringTableContainerSx,
} from './hqWorkflowUiStyles';

const geoPathFilterOptions = createFilterOptions<{ path: string; name: string }>({
  stringify: (o) => `${o.name} ${o.path}`,
});

type SchoolGeoOption = { path: string; name: string; localId: string | null; label: string };

const schoolGeoFilterOptions = createFilterOptions<SchoolGeoOption>({
  stringify: (o) => `${o.label} ${o.name} ${o.localId ?? ''} ${o.path}`,
});

function formatSchoolGeoOptions(
  items: Array<{ schoolKey: string; schoolName: string | null; schoolLocalId: string | null }>,
): SchoolGeoOption[] {
  const options = items
    .map((item) => {
      const path = String(item.schoolKey ?? '').trim();
      if (!path) return null;
      const name = String(item.schoolName ?? '').trim() || path;
      const localId = String(item.schoolLocalId ?? '').trim() || null;
      return { path, name, localId, label: name };
    })
    .filter((o): o is SchoolGeoOption => o != null);
  const duplicateNames = new Set(
    [...options.reduce((counts, o) => counts.set(o.name, (counts.get(o.name) ?? 0) + 1), new Map<string, number>())]
      .filter(([, count]) => count > 1)
      .map(([name]) => name),
  );
  return options
    .map((o) => ({
      ...o,
      label:
        duplicateNames.has(o.name) && o.localId
          ? `${o.name} (${o.localId})`
          : duplicateNames.has(o.name)
            ? `${o.name} (${o.path})`
            : o.name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
}

function formatTehranDateTime(iso: string | null | undefined): string {
  return formatPersianDateTime(iso);
}

function schoolLocalIdDigitsOnly(raw: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of raw) {
    const i = fa.indexOf(ch);
    if (i >= 0) out += String(i);
    else if (ch >= '0' && ch <= '9') out += ch;
  }
  return out;
}

function statusChips(byStatus: Record<string, number>) {
  const entries = Object.entries(byStatus).sort((a, b) => b[1] - a[1]);
  return (
    <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap sx={{ py: 0.5 }}>
      {entries.map(([st, n]) => (
        <Chip
          key={st}
          size="small"
          variant="outlined"
          label={`${internshipPermitStatusFa(st)}: ${n.toLocaleString('fa-IR')}`}
        />
      ))}
    </Stack>
  );
}

type SortKey = 'updatedAt' | 'status' | 'caseTitle' | 'schoolLocalId';

export function PermitMonitoringDashboardPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const territoryAccess = useTerritoryReportModuleAccess('workflows/permit-monitoring');

  const [appliedProvincePath, setAppliedProvincePath] = useState('');
  const [appliedRegionPath, setAppliedRegionPath] = useState('');
  const [appliedSchoolKey, setAppliedSchoolKey] = useState('');
  const [territorySnapshot, setTerritorySnapshot] = useState<InternshipMonitoringSummaryData | null>(null);

  const [tab, setTab] = useState(0);
  const [treeProcess, setTreeProcess] = useState<InternshipMonitoringTerritoryProcess>('permit');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [tableSchoolCode, setTableSchoolCode] = useState('');
  const [tableStatusFilter, setTableStatusFilter] = useState('');
  const [tableNodeFilter, setTableNodeFilter] = useState('');
  const [orderBy, setOrderBy] = useState<SortKey>('updatedAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const [lookupInput, setLookupInput] = useState('');
  const [lookupRows, setLookupRows] = useState<InternshipMonitoringCaseRow[] | null>(null);
  const [lookupOutcome, setLookupOutcome] = useState<InternshipMonitoringLookupOutcome | null>(null);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [tlOpen, setTlOpen] = useState(false);
  const [tlFor, setTlFor] = useState<string | null>(null);
  const [tlData, setTlData] = useState<InternshipMonitoringFlowTimelineData | null>(null);
  const [tlCaseDetail, setTlCaseDetail] = useState<Awaited<ReturnType<typeof fetchInternshipMonitoringCaseDetail>> | null>(null);
  const [tlErr, setTlErr] = useState<string | null>(null);
  const [tlLoading, setTlLoading] = useState(false);
  const [tlFlowLabels, setTlFlowLabels] = useState<Record<string, string>>({});
  const [tlFlowDefName, setTlFlowDefName] = useState('');
  const [tlFlowSpecLoading, setTlFlowSpecLoading] = useState(false);

  const geo = useMemo(
    () => ({
      provincePath: appliedProvincePath.trim() || undefined,
      regionPath: appliedRegionPath.trim() || undefined,
      schoolKey: appliedSchoolKey.trim() || undefined,
    }),
    [appliedProvincePath, appliedRegionPath, appliedSchoolKey],
  );

  const listSchoolCodeFilter = useMemo(() => {
    const code = schoolLocalIdDigitsOnly(tableSchoolCode);
    return code.length >= 4 ? code : undefined;
  }, [tableSchoolCode]);

  const summaryQuery = useQuery({
    queryKey: ['internshipMonitoring', 'summary', geo.provincePath ?? '', geo.regionPath ?? '', geo.schoolKey ?? ''],
    queryFn: () => fetchInternshipMonitoringSummary(geo),
    staleTime: 20_000,
    enabled: territoryAccess.canView,
  });

  const processConfigQuery = useQuery({
    queryKey: ['internshipMonitoring', 'processConfig'],
    queryFn: () => fetchInternshipMonitoringProcessConfig(),
    staleTime: 60_000,
    enabled: territoryAccess.canView,
  });

  const permitTabLabel =
    processConfigQuery.data?.processes.find((p) => p.processKey === 'permit')?.tabLabel || 'مجوز کارورزی';
  const locationTabLabel =
    processConfigQuery.data?.processes.find((p) => p.processKey === 'location')?.tabLabel || 'ثبت محل کارورزی';
  const classificationTabLabel =
    processConfigQuery.data?.processes.find((p) => p.processKey === 'classification')?.tabLabel || 'کلاس‌بندی';
  const staffAssignmentTabLabel =
    processConfigQuery.data?.processes.find((p) => p.processKey === 'staff_assignment')?.tabLabel ||
    'تخصیص نیروی اداری';
  const gradeCertificateTabLabel =
    processConfigQuery.data?.processes.find((p) => p.processKey === 'grade_certificate')?.tabLabel ||
    'نمرات و گواهی';
  const locationMonitoringEnabled = Boolean(
    processConfigQuery.data?.processes.some((p) => p.processKey === 'location' && p.enabled),
  );
  const classificationMonitoringEnabled = Boolean(
    processConfigQuery.data?.processes.some((p) => p.processKey === 'classification' && p.enabled),
  );
  const staffAssignmentMonitoringEnabled = Boolean(
    processConfigQuery.data?.processes.some((p) => p.processKey === 'staff_assignment' && p.enabled),
  );
  const gradeCertificateMonitoringEnabled = Boolean(
    processConfigQuery.data?.processes.some((p) => p.processKey === 'grade_certificate' && p.enabled),
  );
  const locationTreeEnabled = Boolean(
    processConfigQuery.data?.processes.some((p) => p.processKey === 'location' && p.enabled && p.treeEnabled),
  );
  const classificationTreeEnabled = Boolean(
    processConfigQuery.data?.processes.some(
      (p) => p.processKey === 'classification' && p.enabled && p.treeEnabled,
    ),
  );
  const staffAssignmentTreeEnabled = Boolean(
    processConfigQuery.data?.processes.some(
      (p) => p.processKey === 'staff_assignment' && p.enabled && p.treeEnabled,
    ),
  );
  const gradeCertificateTreeEnabled = Boolean(
    processConfigQuery.data?.processes.some(
      (p) => p.processKey === 'grade_certificate' && p.enabled && p.treeEnabled,
    ),
  );

  const tabIndices = useMemo(() => {
    let i = 0;
    const permit = i++;
    const location = locationMonitoringEnabled ? i++ : null;
    const classification = classificationMonitoringEnabled ? i++ : null;
    const staffAssignment = staffAssignmentMonitoringEnabled ? i++ : null;
    const gradeCertificate = gradeCertificateMonitoringEnabled ? i++ : null;
    const tree = i++;
    return { permit, location, classification, staffAssignment, gradeCertificate, tree };
  }, [
    locationMonitoringEnabled,
    classificationMonitoringEnabled,
    staffAssignmentMonitoringEnabled,
    gradeCertificateMonitoringEnabled,
  ]);

  const classificationSummaryQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'classificationSummary',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
    ],
    queryFn: () => fetchInternshipClassificationMonitoringSummary(geo),
    staleTime: 20_000,
    enabled: territoryAccess.canView && classificationTreeEnabled && tab === tabIndices.tree,
  });

  const staffAssignmentSummaryQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'staffAssignmentSummary',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
    ],
    queryFn: () => fetchInternshipStaffAssignmentMonitoringSummary(geo),
    staleTime: 20_000,
    enabled: territoryAccess.canView && staffAssignmentTreeEnabled && tab === tabIndices.tree,
  });

  const gradeCertificateSummaryQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'gradeCertificateSummary',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
    ],
    queryFn: () => fetchGradeCertificateMonitoringSummary(geo),
    staleTime: 20_000,
    enabled: territoryAccess.canView && gradeCertificateTreeEnabled && tab === tabIndices.tree,
  });

  useEffect(() => {
    if (treeProcess === 'location' && !locationTreeEnabled) setTreeProcess('permit');
    else if (treeProcess === 'classification' && !classificationTreeEnabled) setTreeProcess('permit');
    else if (treeProcess === 'staff_assignment' && !staffAssignmentTreeEnabled) setTreeProcess('permit');
    else if (treeProcess === 'grade_certificate' && !gradeCertificateTreeEnabled) setTreeProcess('permit');
  }, [
    treeProcess,
    locationTreeEnabled,
    classificationTreeEnabled,
    staffAssignmentTreeEnabled,
    gradeCertificateTreeEnabled,
  ]);

  const casesQuery = useQuery({
    queryKey: [
      'internshipMonitoring',
      'cases',
      geo.provincePath ?? '',
      geo.regionPath ?? '',
      geo.schoolKey ?? '',
      page,
      pageSize,
      listSchoolCodeFilter ?? '',
      tableStatusFilter ?? '',
      tableNodeFilter ?? '',
    ],
    queryFn: () =>
      fetchInternshipMonitoringCases({
        page: page + 1,
        pageSize,
        ...geo,
        schoolLocalId: listSchoolCodeFilter,
        status: tableStatusFilter || undefined,
        currentNode: tableNodeFilter || undefined,
      }),
    staleTime: 20_000,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    enabled: Boolean(summaryQuery.data) && tab === tabIndices.permit && territoryAccess.canView,
  });

  const summary = summaryQuery.data ?? null;
  const scope = summary?.scope;
  const isSchoolMonitoring = scope?.actor === 'school';
  const showGeoFilters = Boolean(scope?.canGeoFilter);
  const showSchoolCodePanel = Boolean(scope?.allowSchoolCodeLookup);

  useEffect(() => {
    if (!summary) return;
    const noFilter = !appliedProvincePath.trim() && !appliedRegionPath.trim() && !appliedSchoolKey.trim();
    if (noFilter) setTerritorySnapshot(summary);
  }, [summary, appliedProvincePath, appliedRegionPath, appliedSchoolKey]);

  const provinceGeoOptions = useMemo(() => {
    const src = territorySnapshot ?? summary;
    if (!src) return [];
    const map = new Map<string, string>();
    for (const p of src.permitCases.byProvince) {
      const path = String(p.provincePath ?? '').trim();
      if (!path) continue;
      map.set(path, organTerritoryTitle(p.provinceName, path));
    }
    return Array.from(map.entries())
      .filter(([path]) => orgPathTier(path) === 'province')
      .map(([path, name]) => ({ path, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [summary, territorySnapshot]);

  const regionGeoOptions = useMemo(() => {
    const src = territorySnapshot ?? summary;
    if (!src) return [];
    const provKey = appliedProvincePath.trim();
    const provinces = provKey ? src.permitCases.byProvince.filter((x) => x.provincePath === provKey) : src.permitCases.byProvince;
    const map = new Map<string, string>();
    for (const p of provinces) {
      for (const r of p.regions) {
        const rp = r.regionPath;
        if (!rp || rp === p.provincePath) continue;
        map.set(rp, organTerritoryTitle(r.regionName, rp));
      }
    }
    return Array.from(map.entries())
      .filter(([path]) => orgPathTier(path) === 'region')
      .map(([path, name]) => ({ path, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }, [summary, territorySnapshot, appliedProvincePath]);

  const geoSchoolProvincePath =
    appliedProvincePath.trim() || (scope?.actor === 'region_tree' ? String(scope?.orgToken ?? '').trim() : '');

  const geoSchoolsQuery = useQuery({
    queryKey: ['internshipMonitoringGeoSchools', geoSchoolProvincePath, appliedRegionPath],
    queryFn: () =>
      fetchInternshipMonitoringGeoSchools({
        provincePath: geoSchoolProvincePath,
        regionPath: appliedRegionPath.trim() || undefined,
      }),
    enabled: Boolean(geoSchoolProvincePath && showGeoFilters && appliedProvincePath.trim()),
    staleTime: 60_000,
  });

  const schoolGeoOptions = useMemo(
    () => formatSchoolGeoOptions(geoSchoolsQuery.data?.items ?? []),
    [geoSchoolsQuery.data?.items],
  );

  const territoryTreeQueryScope = useMemo(
    () => ({
      provincePath: appliedProvincePath.trim() || undefined,
      regionPath: appliedRegionPath.trim() || undefined,
      schoolKey: appliedSchoolKey.trim() || undefined,
    }),
    [appliedProvincePath, appliedRegionPath, appliedSchoolKey],
  );

  const rows = casesQuery.data?.items ?? [];
  const total = casesQuery.data?.total ?? 0;

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    const mul = order === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      if (orderBy === 'updatedAt') return mul * String(a.updatedAt).localeCompare(String(b.updatedAt));
      if (orderBy === 'status') return mul * String(a.status).localeCompare(String(b.status));
      if (orderBy === 'schoolLocalId') return mul * String(a.schoolLocalId).localeCompare(String(b.schoolLocalId));
      return mul * String(a.caseTitle).localeCompare(String(b.caseTitle), 'fa');
    });
    return copy;
  }, [rows, orderBy, order]);

  const displayRows = lookupRows ?? sortedRows;

  const statusFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      const st = String(r.status ?? '').trim().toUpperCase();
      if (st) set.add(st);
    }
    if (tableStatusFilter) set.add(tableStatusFilter);
    return [...set].sort((a, b) => internshipPermitStatusFa(a).localeCompare(internshipPermitStatusFa(b), 'fa'));
  }, [rows, tableStatusFilter]);

  const nodeFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      const n = String(r.currentNode ?? '').trim();
      if (n) set.add(n);
    }
    if (tableNodeFilter) set.add(tableNodeFilter);
    return [...set].sort();
  }, [rows, tableNodeFilter]);

  const handleSort = (key: SortKey) => {
    if (orderBy === key) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setOrderBy(key);
      setOrder('desc');
    }
  };

  const runSchoolCodeLookup = async () => {
    const code = schoolLocalIdDigitsOnly(lookupInput);
    if (code.length < 4) {
      setLookupErr('کد مدرسه باید حداقل ۴ رقم باشد');
      return;
    }
    setLookupLoading(true);
    setLookupErr(null);
    setLookupRows(null);
    try {
      const res = await lookupInternshipMonitoringBySchoolCode({ schoolLocalId: code, ...geo });
      setLookupRows(res.items);
      setLookupOutcome(res.outcome);
      setLookupMessage(res.message ?? null);
      if (res.items.length) setTab(0);
    } catch (e) {
      setLookupErr(e instanceof Error ? e.message : 'خطا در جستجو');
    } finally {
      setLookupLoading(false);
    }
  };

  const openTimeline = async (instanceId: string) => {
    setTlFor(instanceId);
    setTlOpen(true);
    setTlData(null);
    setTlCaseDetail(null);
    setTlErr(null);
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
        const flowKey = tl.flowKey || FLOW_KEY;
        const meta = await fetchPublishedFlowSpecMeta(flowKey);
        setTlFlowDefName(meta.name);
        setTlFlowLabels(meta.labels);
      } catch {
        setTlFlowLabels({});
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

  const refreshAll = () => {
    setLookupRows(null);
    setLookupOutcome(null);
    setLookupMessage(null);
    void queryClient.invalidateQueries({ queryKey: ['internshipMonitoring'] });
  };

  if (!territoryAccess.canView) {
    return (
      <Paper variant="outlined" sx={{ p: 4, borderRadius: 2, textAlign: 'center' }}>
        <Typography variant="h6" fontWeight={800} gutterBottom>
          دسترسی محدود
        </Typography>
        <Typography variant="body2" color="text.secondary">
          مشاهدهٔ رصد فرآیندهای کارآموزی برای نقش فعال شما فعال نیست.
        </Typography>
      </Paper>
    );
  }

  const summaryErr = summaryQuery.error instanceof Error ? summaryQuery.error.message : null;
  const listErr = casesQuery.error instanceof Error ? casesQuery.error.message : null;

  return (
    <Stack gap={2}>
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={hqWorkflowCardTopInsetBarSx(theme)}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ px: 2, py: 1.25 }}>
            <Stack direction="row" alignItems="center" gap={1}>
              <TravelExploreOutlinedIcon color="primary" />
              <Box>
                <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
                  رصد فرآیندهای کارآموزی
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  مجوز · ثبت محل · کلاس‌بندی · تخصیص نیرو · درخت وضعیت
                </Typography>
              </Box>
            </Stack>
            <Button size="small" startIcon={<RefreshOutlinedIcon />} onClick={refreshAll}>
              بروزرسانی
            </Button>
          </Stack>
        </Box>

        {(summaryQuery.isLoading || summaryQuery.isFetching) && <LinearProgress />}

        {summaryErr && (
          <Alert severity="error" sx={{ m: 2 }}>
            {summaryErr}
          </Alert>
        )}

        {summary && (
          <Box sx={{ px: 2, py: 1.5 }}>
            <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" useFlexGap>
              <Chip
                label={`${summary.permitCases.totals.submitted.toLocaleString('fa-IR')} درخواست`}
                color="primary"
                size="small"
              />
              {scope?.orgTokenName && (
                <Chip size="small" variant="outlined" label={`محدوده: ${scope.orgTokenName}`} />
              )}
              {scope?.orgTokenLocalId && <OrganUnitCodeCaption localId={scope.orgTokenLocalId} />}
            </Stack>
            {statusChips(summary.permitCases.totals.byStatus)}
            {summary.locationCases && summary.locationCases.totals.submitted > 0 && (
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                <Chip
                  size="small"
                  color="secondary"
                  variant="outlined"
                  label={`${summary.locationCases.totals.submitted.toLocaleString('fa-IR')} ثبت محل`}
                />
                {Object.entries(summary.locationCases.totals.byStatus).map(([st, n]) => (
                  <Chip key={`loc-${st}`} size="small" variant="outlined" label={`${locationRegistrationStatusFa(st)}: ${Number(n).toLocaleString('fa-IR')}`} />
                ))}
              </Stack>
            )}
          </Box>
        )}

        {showGeoFilters && (
          <Box sx={{ px: 2, pb: 2 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5}>
              <Autocomplete
                size="small"
                options={provinceGeoOptions}
                filterOptions={geoPathFilterOptions}
                getOptionLabel={(o) => o.name}
                value={provinceGeoOptions.find((o) => o.path === appliedProvincePath) ?? null}
                onChange={(_, v) => {
                  setAppliedProvincePath(v?.path ?? '');
                  setAppliedRegionPath('');
                  setAppliedSchoolKey('');
                  setPage(0);
                  setLookupRows(null);
                }}
                renderInput={(params) => <TextField {...params} label="استان" />}
                sx={{ minWidth: 200, flex: 1 }}
              />
              <Autocomplete
                size="small"
                disabled={!appliedProvincePath}
                options={regionGeoOptions}
                filterOptions={geoPathFilterOptions}
                getOptionLabel={(o) => o.name}
                value={regionGeoOptions.find((o) => o.path === appliedRegionPath) ?? null}
                onChange={(_, v) => {
                  setAppliedRegionPath(v?.path ?? '');
                  setAppliedSchoolKey('');
                  setPage(0);
                  setLookupRows(null);
                }}
                renderInput={(params) => <TextField {...params} label="منطقه" />}
                sx={{ minWidth: 200, flex: 1 }}
              />
              <Autocomplete
                size="small"
                disabled={!appliedProvincePath}
                options={schoolGeoOptions}
                filterOptions={schoolGeoFilterOptions}
                getOptionLabel={(o) => o.label}
                value={schoolGeoOptions.find((o) => o.path === appliedSchoolKey) ?? null}
                onChange={(_, v) => {
                  setAppliedSchoolKey(v?.path ?? '');
                  setPage(0);
                  setLookupRows(null);
                }}
                loading={geoSchoolsQuery.isFetching}
                renderInput={(params) => <TextField {...params} label="مدرسه" />}
                sx={{ minWidth: 220, flex: 1.2 }}
              />
            </Stack>
          </Box>
        )}

      </Paper>

      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ ...hqWorkflowPrimaryTabsSx(theme), px: 1 }}>
          <Tab label={permitTabLabel} />
          {locationMonitoringEnabled ? <Tab label={locationTabLabel} /> : null}
          {classificationMonitoringEnabled ? <Tab label={classificationTabLabel} /> : null}
          {staffAssignmentMonitoringEnabled ? <Tab label={staffAssignmentTabLabel} /> : null}
          {gradeCertificateMonitoringEnabled ? <Tab label={gradeCertificateTabLabel} /> : null}
          <Tab label="درخت وضعیت" />
        </Tabs>

        {tab === tabIndices.permit && (
          <Box sx={{ p: 2 }}>
            {showSchoolCodePanel && (
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={800} gutterBottom>
                  جستجوی سریع با کد مدرسه
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
                  <TextField
                    size="small"
                    label="کد مدرسه (local_id)"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void runSchoolCodeLookup()}
                    inputProps={{ dir: 'ltr', style: { textAlign: 'right' } }}
                    sx={{ minWidth: 200, flex: 1 }}
                  />
                  <Button variant="contained" startIcon={<SearchIcon />} onClick={() => void runSchoolCodeLookup()} disabled={lookupLoading}>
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
            )}
            {!lookupRows && (
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mb: 1.5 }} flexWrap="wrap">
                {!isSchoolMonitoring && (
                  <TextField
                    size="small"
                    label="فیلتر کد مدرسه در جدول"
                    value={tableSchoolCode}
                    onChange={(e) => { setTableSchoolCode(e.target.value); setPage(0); }}
                    inputProps={{ dir: 'ltr', style: { textAlign: 'right' } }}
                    sx={{ minWidth: 160 }}
                  />
                )}
                <FormControl size="small" sx={{ minWidth: 140 }}>
                  <InputLabel>وضعیت</InputLabel>
                  <Select
                    label="وضعیت"
                    value={tableStatusFilter}
                    onChange={(e) => { setTableStatusFilter(e.target.value); setPage(0); }}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {statusFilterOptions.map((st) => (
                      <MenuItem key={st} value={st}>
                        {internshipPermitStatusFa(st)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 160 }}>
                  <InputLabel>مرحله فعلی</InputLabel>
                  <Select
                    label="مرحله فعلی"
                    value={tableNodeFilter}
                    onChange={(e) => { setTableNodeFilter(e.target.value); setPage(0); }}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {nodeFilterOptions.map((n) => (
                      <MenuItem key={n} value={n}>
                        {faFlowNodeLabel(n, {})}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
            )}

            {listErr && <Alert severity="error" sx={{ mb: 1 }}>{listErr}</Alert>}
            {casesQuery.isFetching && <LinearProgress sx={{ mb: 1 }} />}

            <TableContainer sx={monitoringTableContainerSx()}>
              <Table size="small" sx={hqMonitoringCasesTableSx(theme)}>
                <TableHead>
                  <TableRow>
                    <TableCell>
                      <TableSortLabel active={orderBy === 'caseTitle'} direction={orderBy === 'caseTitle' ? order : 'desc'} onClick={() => handleSort('caseTitle')}>
                        عنوان / رشته
                      </TableSortLabel>
                    </TableCell>
                    <TableCell>
                      <TableSortLabel active={orderBy === 'schoolLocalId'} direction={orderBy === 'schoolLocalId' ? order : 'desc'} onClick={() => handleSort('schoolLocalId')}>
                        کد مدرسه
                      </TableSortLabel>
                    </TableCell>
                    <TableCell>نام مدرسه</TableCell>
                    <TableCell>استان</TableCell>
                    <TableCell>منطقه</TableCell>
                    <TableCell>شیوه اجرای دوره</TableCell>
                    <TableCell>پایه</TableCell>
                    <TableCell>
                      <TableSortLabel active={orderBy === 'status'} direction={orderBy === 'status' ? order : 'desc'} onClick={() => handleSort('status')}>
                        وضعیت
                      </TableSortLabel>
                    </TableCell>
                    <TableCell>مرحله</TableCell>
                    <TableCell>کد پیگیری</TableCell>
                    <TableCell>
                      <TableSortLabel active={orderBy === 'updatedAt'} direction={orderBy === 'updatedAt' ? order : 'desc'} onClick={() => handleSort('updatedAt')}>
                        آخرین بروزرسانی
                      </TableSortLabel>
                    </TableCell>
                    <TableCell align="center">عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {displayRows.map((r) => {
                    const branchFa = MAJOR_BRANCHES.find((b) => b.value === String(r.majorBranch ?? ''))?.label;
                    const titleLine = [r.caseTitle || r.planTitle, r.major, branchFa].filter(Boolean).join(' · ') || '—';
                    return (
                      <TableRow key={r.instanceId} hover>
                        <TableCell sx={monitoringCasesTableColSx.title}>
                          <Tooltip title={titleLine}>
                            <Typography variant="body2" noWrap sx={{ maxWidth: 200 }}>
                              {titleLine}
                            </Typography>
                          </Tooltip>
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.code}>
                          {r.schoolLocalId ? toPersianDigits(r.schoolLocalId) : '—'}
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.schoolName}>
                          <Typography variant="body2" noWrap sx={{ maxWidth: 160 }}>
                            {r.schoolName || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.territory}>
                          <Typography variant="body2" noWrap sx={{ maxWidth: 120 }}>
                            {r.provinceName || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.territory}>
                          <Typography variant="body2" noWrap sx={{ maxWidth: 120 }}>
                            {r.regionName || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.period}>
                          {internshipPeriodLocationFa(r.periodType, r.locationScope, r.courseRoute)}
                        </TableCell>
                        <TableCell>{r.grade ? toPersianDigits(r.grade) : '—'}</TableCell>
                        <TableCell>
                          <Chip size="small" variant="outlined" label={internshipPermitStatusFa(r.status)} />
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.stage}>
                          {faFlowNodeLabel(r.currentNode, {})}
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.tracking}>
                          {r.trackingCode ? toPersianDigits(r.trackingCode) : '—'}
                        </TableCell>
                        <TableCell sx={monitoringCasesTableColSx.date}>{formatTehranDateTime(r.updatedAt)}</TableCell>
                        <TableCell align="center">
                          <InternshipMonitoringCaseActionsCell row={r} onOpenTimeline={(id) => void openTimeline(id)} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!displayRows.length && !casesQuery.isLoading && (
                    <TableRow>
                      <TableCell colSpan={12} align="center">
                        <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                          پرونده‌ای یافت نشد
                        </Typography>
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
                labelDisplayedRows={({ from, to, count }) =>
                  `${from.toLocaleString('fa-IR')}–${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
                }
              />
            )}
          </Box>
        )}

        {locationMonitoringEnabled && tab === tabIndices.location && (
          <LocationMonitoringCasesPanel geo={geo} enabled={tab === tabIndices.location} />
        )}

        {classificationMonitoringEnabled && tabIndices.classification != null && tab === tabIndices.classification && (
          <ClassificationMonitoringCasesPanel geo={geo} enabled={tab === tabIndices.classification} />
        )}

        {staffAssignmentMonitoringEnabled && tabIndices.staffAssignment != null && tab === tabIndices.staffAssignment && (
          <StaffAssignmentMonitoringCasesPanel geo={geo} enabled={tab === tabIndices.staffAssignment} />
        )}

        {gradeCertificateMonitoringEnabled &&
          tabIndices.gradeCertificate != null &&
          tab === tabIndices.gradeCertificate && (
            <GradeCertificateMonitoringCasesPanel geo={geo} enabled={tab === tabIndices.gradeCertificate} />
          )}

        {tab === tabIndices.tree && summary && (
          <Box sx={{ p: 2 }}>
            <Stack direction="row" gap={1} sx={{ mb: 2 }} flexWrap="wrap">
              <Chip
                label={permitTabLabel}
                color={treeProcess === 'permit' ? 'primary' : 'default'}
                onClick={() => setTreeProcess('permit')}
                variant={treeProcess === 'permit' ? 'filled' : 'outlined'}
              />
              {locationTreeEnabled && summary.locationCases ? (
                <Chip
                  label={locationTabLabel}
                  color={treeProcess === 'location' ? 'primary' : 'default'}
                  onClick={() => setTreeProcess('location')}
                  variant={treeProcess === 'location' ? 'filled' : 'outlined'}
                />
              ) : null}
              {classificationTreeEnabled ? (
                <Chip
                  label={classificationTabLabel}
                  color={treeProcess === 'classification' ? 'primary' : 'default'}
                  onClick={() => setTreeProcess('classification')}
                  variant={treeProcess === 'classification' ? 'filled' : 'outlined'}
                />
              ) : null}
              {staffAssignmentTreeEnabled ? (
                <Chip
                  label={staffAssignmentTabLabel}
                  color={treeProcess === 'staff_assignment' ? 'primary' : 'default'}
                  onClick={() => setTreeProcess('staff_assignment')}
                  variant={treeProcess === 'staff_assignment' ? 'filled' : 'outlined'}
                />
              ) : null}
              {gradeCertificateTreeEnabled ? (
                <Chip
                  label={gradeCertificateTabLabel}
                  color={treeProcess === 'grade_certificate' ? 'primary' : 'default'}
                  onClick={() => setTreeProcess('grade_certificate')}
                  variant={treeProcess === 'grade_certificate' ? 'filled' : 'outlined'}
                />
              ) : null}
            </Stack>
            {(treeProcess === 'classification' && classificationSummaryQuery.isFetching) ||
            (treeProcess === 'staff_assignment' && staffAssignmentSummaryQuery.isFetching) ||
            (treeProcess === 'grade_certificate' && gradeCertificateSummaryQuery.isFetching) ? (
              <LinearProgress sx={{ mb: 1 }} />
            ) : null}
            {(treeProcess === 'classification' && classificationSummaryQuery.error) ||
            (treeProcess === 'staff_assignment' && staffAssignmentSummaryQuery.error) ||
            (treeProcess === 'grade_certificate' && gradeCertificateSummaryQuery.error) ? (
              <Alert severity="error" sx={{ mb: 1 }}>
                {treeProcess === 'classification'
                  ? classificationSummaryQuery.error instanceof Error
                    ? classificationSummaryQuery.error.message
                    : 'خطا در بارگذاری درخت کلاس‌بندی'
                  : treeProcess === 'grade_certificate'
                    ? gradeCertificateSummaryQuery.error instanceof Error
                      ? gradeCertificateSummaryQuery.error.message
                      : 'خطا در بارگذاری درخت نمرات/گواهی'
                    : staffAssignmentSummaryQuery.error instanceof Error
                      ? staffAssignmentSummaryQuery.error.message
                      : 'خطا در بارگذاری درخت تخصیص نیرو'}
              </Alert>
            ) : null}
            <PermitTerritoryTreeView
              tree={
                treeProcess === 'location' && summary.locationCases
                  ? summary.locationCases.byProvince
                  : treeProcess === 'classification'
                    ? classificationSummaryQuery.data?.classificationCases.byProvince ?? []
                    : treeProcess === 'staff_assignment'
                      ? staffAssignmentSummaryQuery.data?.staffAssignmentCases.byProvince ?? []
                      : treeProcess === 'grade_certificate'
                        ? gradeCertificateSummaryQuery.data?.gradeCertificateCases.byProvince ?? []
                        : summary.permitCases.byProvince
              }
              queryScope={territoryTreeQueryScope}
              process={treeProcess}
            />
          </Box>
        )}
      </Paper>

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
                گردش کار مجوز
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
          <InternshipFlowTimelinePanel
            instanceId={tlFor}
            data={tlData}
            caseDetail={tlCaseDetail}
            flowDefName={tlFlowDefName}
            flowLabels={tlFlowLabels}
            loading={tlLoading}
            flowSpecLoading={tlFlowSpecLoading}
            error={tlErr}
          />
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
