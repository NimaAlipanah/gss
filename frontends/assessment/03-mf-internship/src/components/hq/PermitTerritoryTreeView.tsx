import { memo, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  useTheme,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { InternshipMonitoringTerritoryProcess, InternshipMonitoringTerritoryTree } from '../../api/monitoring';
import {
  fetchInternshipMonitoringTerritorySchools,
  locationRegistrationStatusFa,
} from '../../api/monitoring';
import { OrganUnitCodeCaption, organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import {
  internshipClassificationStatusFa,
  internshipPermitStatusFa,
  internshipStaffAssignmentStatusFa,
} from '../../utils/internshipResetLabels';
import { hqWorkflowRtlDataTableSx } from '../../pages/hq/hqWorkflowUiStyles';

const SCHOOLS_PAGE_SIZE = 50;
const REGIONS_PAGE_SIZE = 25;

export type MonitoringTerritoryProcess = InternshipMonitoringTerritoryProcess;

export type PermitTerritoryTreeQueryScope = {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
};

type PermitTerritoryTreeViewProps = {
  tree: InternshipMonitoringTerritoryTree[];
  queryScope?: PermitTerritoryTreeQueryScope;
  process?: MonitoringTerritoryProcess;
};

function resolveStatusLabel(process: MonitoringTerritoryProcess, status: string): string {
  if (process === 'location') return locationRegistrationStatusFa(status);
  if (process === 'classification') return internshipClassificationStatusFa(status);
  if (process === 'staff_assignment') return internshipStaffAssignmentStatusFa(status);
  if (process === 'grade_certificate') {
    const map: Record<string, string> = {
      manager_approved: 'تأیید نهایی مدیر',
      submitted: 'ارسال‌شده',
      draft: 'پیش‌نویس',
    };
    return map[String(status || '').trim()] || status || '—';
  }
  return internshipPermitStatusFa(status);
}

const accordionUnmountSx = {
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: 1,
  '&:before': { display: 'none' },
  overflow: 'hidden',
} as const;

const territoryMonoCellSx = {
  direction: 'ltr' as const,
  textAlign: 'right' as const,
  fontFamily: 'monospace',
  fontSize: 12,
  wordBreak: 'break-all' as const,
};

function toFaDigits(s: string): string {
  return s.replace(/[0-9]/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)] ?? ch);
}

function statusSummaryText(byStatus: Record<string, number>, process: MonitoringTerritoryProcess): string {
  const entries = Object.entries(byStatus).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return '—';
  return entries
    .map(([st, n]) => `${resolveStatusLabel(process, st)}: ${n.toLocaleString('fa-IR')}`)
    .join(' · ');
}

const StatusChips = memo(function StatusChips({
  byStatus,
  process,
}: {
  byStatus: Record<string, number>;
  process: MonitoringTerritoryProcess;
}) {
  const entries = useMemo(() => Object.entries(byStatus).sort((a, b) => b[1] - a[1]), [byStatus]);
  if (!entries.length) return null;
  return (
    <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap sx={{ py: 0.5 }}>
      {entries.map(([st, n]) => (
        <Chip
          key={st}
          size="small"
          variant="outlined"
          label={`${resolveStatusLabel(process, st)}: ${n.toLocaleString('fa-IR')}`}
        />
      ))}
    </Stack>
  );
});

type TerritorySchool = InternshipMonitoringTerritoryTree['regions'][number]['schools'][number];

function RegionSchoolsPanel({
  regionPath,
  queryScope,
  process,
  enabled,
}: {
  regionPath: string;
  queryScope?: PermitTerritoryTreeQueryScope;
  process: MonitoringTerritoryProcess;
  enabled: boolean;
}) {
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ['internshipMonitoring', 'regionSchools', process, regionPath, page, queryScope?.provincePath, queryScope?.regionPath, queryScope?.schoolKey],
    queryFn: () =>
      fetchInternshipMonitoringTerritorySchools({
        territoryRegionPath: regionPath,
        page: page + 1,
        pageSize: SCHOOLS_PAGE_SIZE,
        process,
        ...queryScope,
      }),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  });

  const schools = q.data?.items ?? [];
  const total = q.data?.total ?? 0;

  return (
    <Box sx={{ pt: 1 }}>
      {q.isLoading && <CircularProgress size={22} />}
      {q.error && (
        <Typography variant="caption" color="error">
          {q.error instanceof Error ? q.error.message : 'خطا در بارگذاری مدارس'}
        </Typography>
      )}
      <TableContainer sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <Table size="small" sx={hqWorkflowRtlDataTableSx(theme)}>
          <TableHead>
            <TableRow>
              <TableCell>نام مدرسه</TableCell>
              <TableCell>کد مدرسه</TableCell>
              <TableCell align="center">تعداد</TableCell>
              <TableCell>وضعیت‌ها</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {schools.map((school) => (
              <TableRow key={school.schoolKey}>
                <TableCell sx={{ maxWidth: 220 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {school.schoolName || '—'}
                  </Typography>
                </TableCell>
                <TableCell sx={territoryMonoCellSx}>
                  {school.schoolLocalId ? toFaDigits(school.schoolLocalId) : '—'}
                </TableCell>
                <TableCell align="center">{school.total.toLocaleString('fa-IR')}</TableCell>
                <TableCell>
                  <Typography variant="caption" color="text.secondary">
                    {statusSummaryText(school.byStatus, process)}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
            {!schools.length && !q.isLoading && (
              <TableRow>
                <TableCell colSpan={4}>
                  <Typography variant="body2" color="text.secondary" align="center">
                    مدرسه‌ای یافت نشد
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {total > SCHOOLS_PAGE_SIZE && (
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={SCHOOLS_PAGE_SIZE}
          rowsPerPageOptions={[SCHOOLS_PAGE_SIZE]}
          labelDisplayedRows={({ from, to, count }) =>
            `${from.toLocaleString('fa-IR')}–${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
          }
        />
      )}
    </Box>
  );
}

export function PermitTerritoryTreeView({ tree, queryScope, process = 'permit' }: PermitTerritoryTreeViewProps) {
  const [regionPage, setRegionPage] = useState(0);
  const [expandedProvince, setExpandedProvince] = useState<string | false>(false);
  const [expandedRegion, setExpandedRegion] = useState<string | false>(false);
  const singleProvinceKey = useMemo(
    () => (tree.length === 1 ? tree[0]?.provincePath ?? null : null),
    [tree],
  );

  useEffect(() => {
    setExpandedProvince(singleProvinceKey ?? false);
    setExpandedRegion(false);
    setRegionPage(0);
  }, [singleProvinceKey, process, tree]);

  if (!tree.length) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
        داده‌ای برای نمایش درخت وضعیت وجود ندارد.
      </Typography>
    );
  }

  return (
    <Stack gap={2}>
      {tree.map((prov) => {
        const provTitle = organTerritoryTitle(prov.provinceName, prov.provincePath);
        const regions = prov.regions;
        const regionSlice = regions.slice(regionPage * REGIONS_PAGE_SIZE, (regionPage + 1) * REGIONS_PAGE_SIZE);
        const provinceExpanded = expandedProvince === prov.provincePath;

        return (
          <Accordion
            key={prov.provincePath}
            expanded={provinceExpanded}
            onChange={(_, isExpanded) => {
              setExpandedProvince(isExpanded ? prov.provincePath : false);
              setExpandedRegion(false);
              setRegionPage(0);
            }}
            slotProps={{ transition: { unmountOnExit: true } }}
            sx={accordionUnmountSx}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap sx={{ width: '100%', pr: 1 }}>
                <Typography variant="subtitle2" fontWeight={800}>
                  {provTitle}
                </Typography>
                <OrganUnitCodeCaption localId={prov.provinceLocalId} />
                <Chip size="small" label={`${prov.total.toLocaleString('fa-IR')} درخواست`} color="primary" variant="outlined" />
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              {provinceExpanded ? (
                <>
                  <StatusChips byStatus={prov.byStatus} process={process} />
                  <Stack gap={1} sx={{ mt: 1 }}>
                    {regionSlice.map((reg) => {
                      const regTitle = organTerritoryTitle(reg.regionName, reg.regionPath);
                      const schoolCount = reg.schoolCount ?? reg.schools?.length ?? 0;
                      const regionExpanded = expandedRegion === reg.regionPath;
                      return (
                        <Accordion
                          key={reg.regionPath}
                          expanded={regionExpanded}
                          onChange={(_, isExpanded) => {
                            setExpandedRegion(isExpanded ? reg.regionPath : false);
                          }}
                          slotProps={{ transition: { unmountOnExit: true } }}
                          sx={accordionUnmountSx}
                        >
                          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap sx={{ width: '100%', pr: 1 }}>
                              <Typography variant="body2" fontWeight={700}>
                                {regTitle}
                              </Typography>
                              <OrganUnitCodeCaption localId={reg.regionLocalId} />
                              <Chip size="small" variant="outlined" label={`${reg.total.toLocaleString('fa-IR')} درخواست`} />
                              <Chip size="small" variant="outlined" label={`${schoolCount.toLocaleString('fa-IR')} مدرسه`} />
                            </Stack>
                          </AccordionSummary>
                          <AccordionDetails>
                            {regionExpanded ? (
                              <>
                                <StatusChips byStatus={reg.byStatus} process={process} />
                                <RegionSchoolsPanel
                                  regionPath={reg.regionPath}
                                  queryScope={queryScope}
                                  process={process}
                                  enabled={regionExpanded}
                                />
                              </>
                            ) : null}
                          </AccordionDetails>
                        </Accordion>
                      );
                    })}
                  </Stack>
                  {regions.length > REGIONS_PAGE_SIZE && (
                    <TablePagination
                      component="div"
                      count={regions.length}
                      page={regionPage}
                      onPageChange={(_, p) => {
                        setRegionPage(p);
                        setExpandedRegion(false);
                      }}
                      rowsPerPage={REGIONS_PAGE_SIZE}
                      rowsPerPageOptions={[REGIONS_PAGE_SIZE]}
                    />
                  )}
                </>
              ) : null}
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Stack>
  );
}
