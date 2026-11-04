import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import AssignmentReturnOutlinedIcon from '@mui/icons-material/AssignmentReturnOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DomainOutlinedIcon from '@mui/icons-material/DomainOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import SouthOutlinedIcon from '@mui/icons-material/SouthOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import MoreHorizOutlinedIcon from '@mui/icons-material/MoreHorizOutlined';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import ReplayOutlinedIcon from '@mui/icons-material/ReplayOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import SyncAltOutlinedIcon from '@mui/icons-material/SyncAltOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import { openInternshipPermitPrint } from '../api/permitVerification';
import type { SvgIconComponent } from '@mui/icons-material';
import type { InternshipMonitoringCaseDetail, InternshipMonitoringFlowTimelineData } from '../api/monitoring';
import { getOrganNamesByPaths } from '../api/baseEntity';
import { useAuth } from '../context/AuthContext';
import {
  faFlowNodeLabel,
  faPermitDomainStatus,
  internshipFlowTitleFa,
} from '../utils/internshipFlowTimelinePresentation';
import {
  APPROVAL_ENTRY_ACTION_FA,
  APPROVAL_LEVEL_STATUS_FA,
  type ApprovalLevelStatus,
  type MonitoringApprovalEntry,
  buildMonitoringApprovalEntries,
  buildMonitoringApprovalRequest,
  buildMonitoringApprovalSummary,
  formatMonitoringDisplayValue,
} from '../utils/internshipMonitoringApprovalModel';
import { formatPersianDateTime, toPersianDigits, compareInstantsAsc, earliestInstant } from '../utils/persianDigits';
import { internshipPeriodLocationFa } from '../utils/internshipResetLabels';
import { PERIOD_LABELS, LOCATION_LABELS } from '../constants';
import { ensureMajorDisplayLoaded } from '../utils/majorDisplay';

const LEVEL_ICONS: Record<string, SvgIconComponent> = {
  region_expert: MapOutlinedIcon,
  province_expert: DomainOutlinedIcon,
  hq: ApartmentOutlinedIcon,
};

const STATUS_ICON: Record<ApprovalLevelStatus, SvgIconComponent> = {
  approved: TaskAltOutlinedIcon,
  rejected: CancelOutlinedIcon,
  returned: AssignmentReturnOutlinedIcon,
  pending: PendingActionsOutlinedIcon,
  waiting: MoreHorizOutlinedIcon,
  viewed: CheckCircleOutlineIcon,
};

const STATUS_COLORS: Record<
  ApprovalLevelStatus,
  { main: string; light: string; chip: 'success' | 'error' | 'warning' | 'info' | 'default' }
> = {
  approved: { main: 'success.main', light: 'success.light', chip: 'success' },
  rejected: { main: 'error.main', light: 'error.light', chip: 'error' },
  returned: { main: 'warning.main', light: 'warning.light', chip: 'warning' },
  pending: { main: 'info.main', light: 'info.light', chip: 'info' },
  viewed: { main: 'info.main', light: 'info.light', chip: 'info' },
  waiting: { main: 'grey.500', light: 'grey.300', chip: 'default' },
};

const SUMMARY_TONE_BG: Record<string, string> = {
  info: 'info.50',
  success: 'success.50',
  error: 'error.50',
  warning: 'warning.50',
};

const ENTRY_ICONS: Record<string, SvgIconComponent> = {
  created: NoteAddOutlinedIcon,
  submit: SendOutlinedIcon,
  resubmit: ReplayOutlinedIcon,
  approve: TaskAltOutlinedIcon,
  reject: CancelOutlinedIcon,
  return: AssignmentReturnOutlinedIcon,
  recall: ReplayOutlinedIcon,
};

const SUMMARY_ICONS: Record<string, SvgIconComponent> = {
  verified: VerifiedOutlinedIcon,
  cancel: CancelOutlinedIcon,
  assignment_return: AssignmentReturnOutlinedIcon,
  sync_alt: SyncAltOutlinedIcon,
  fact_check: FactCheckOutlinedIcon,
};

function InfoTile({ label, value }: { label: string; value: string }) {
  const v = String(value ?? '').trim();
  if (!v || v === '—') return null;
  return (
    <Box
      sx={{
        px: 1.5,
        py: 1.25,
        borderRadius: 2,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        minHeight: 68,
      }}
    >
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={800} sx={{ mt: 0.35, lineHeight: 1.5 }}>
        {formatMonitoringDisplayValue(v)}
      </Typography>
    </Box>
  );
}

function CaseInfoSection({
  flowTitle,
  caseDetail,
  data,
  flowLabels,
  periodFa,
  locationFa,
  summary,
  majorDisplay,
}: {
  flowTitle: string;
  caseDetail: InternshipMonitoringCaseDetail | null;
  data: InternshipMonitoringFlowTimelineData | null;
  flowLabels: Record<string, string>;
  periodFa: string;
  locationFa: string;
  summary: InternshipMonitoringCaseDetail['summary'] | undefined;
  majorDisplay: string;
}) {
  const statusFa = faPermitDomainStatus(caseDetail?.status);
  const stageFa = faFlowNodeLabel(data?.currentNode ?? caseDetail?.currentNode, flowLabels);
  const titleLine = String(summary?.caseTitle ?? summary?.planTitle ?? '').trim();

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'action.hover' }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SchoolOutlinedIcon sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" fontWeight={900}>
            {flowTitle}
          </Typography>
          {titleLine && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              {formatMonitoringDisplayValue(titleLine)}
            </Typography>
          )}
        </Box>
        {statusFa && statusFa !== '—' && (
          <Chip size="small" color="primary" variant="outlined" label={statusFa} sx={{ fontWeight: 700 }} />
        )}
      </Stack>

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        gap={1.5}
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
        }}
      >
        <InfoTile label="مرحله فعلی" value={stageFa} />
        <InfoTile label="کد پیگیری" value={String(caseDetail?.trackingCode ?? '')} />
        <InfoTile label="مدرسه" value={String(summary?.schoolName ?? '')} />
        <InfoTile label="کد مدرسه" value={String(summary?.schoolLocalId ?? '')} />
        <InfoTile label="استان" value={String(summary?.provinceName ?? '')} />
        <InfoTile label="منطقه" value={String(summary?.regionName ?? '')} />
        <InfoTile label="نوع هنرستان" value={String(summary?.schoolStageTypeLabel ?? '')} />
        <InfoTile label="پایه" value={String(summary?.grade ?? '')} />
        <InfoTile label="رشته" value={majorDisplay} />
        <InfoTile label="شیوه اجرای دوره" value={periodFa} />
        <InfoTile label="محل اجرا" value={locationFa} />
      </Stack>
    </Paper>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: SvgIconComponent }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        borderRadius: 2.5,
        flex: 1,
        minWidth: 140,
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Box>
          <Typography variant="caption" color="text.secondary" display="block">
            {label}
          </Typography>
          <Typography variant="body2" fontWeight={800} sx={{ mt: 0.25 }}>
            {value}
          </Typography>
        </Box>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'action.hover',
            color: 'text.secondary',
          }}
        >
          <Icon sx={{ fontSize: 20 }} />
        </Box>
      </Stack>
    </Paper>
  );
}

function resolveEntryLevelIndex(entry: MonitoringApprovalEntry): number {
  if (entry.action === 'created' || entry.action === 'submit' || entry.action === 'resubmit') {
    return entry.toLevel >= 0 ? entry.toLevel : 0;
  }
  if (entry.fromLevel >= 0) return entry.fromLevel;
  if (entry.toLevel >= 0) return entry.toLevel;
  return 0;
}

function sortEntriesChronologically(entries: MonitoringApprovalEntry[]): MonitoringApprovalEntry[] {
  return [...entries].sort((a, b) => compareInstantsAsc(a.timestamp, b.timestamp));
}

function TimelineStartMarker({
  startedAt,
  subtitle,
}: {
  startedAt: string | null;
  subtitle?: string;
}) {
  const theme = useTheme();
  return (
    <Paper
      variant="outlined"
      sx={{
        mb: 2,
        px: 1.5,
        py: 1.25,
        borderRadius: 2.5,
        borderStyle: 'dashed',
        borderColor: 'primary.light',
        bgcolor: alpha(theme.palette.primary.main, 0.04),
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.5} flexWrap="wrap">
        <Stack direction="row" alignItems="center" gap={1}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 1,
            }}
          >
            <FlagOutlinedIcon sx={{ fontSize: 18 }} />
          </Box>
          <Box>
            <Typography variant="body2" fontWeight={800} color="primary.main">
              شروع فرآیند
            </Typography>
            {subtitle ? (
              <Typography variant="caption" color="text.secondary" display="block">
                {subtitle}
              </Typography>
            ) : null}
          </Box>
        </Stack>
        <Stack direction="row" alignItems="center" gap={0.75} color="text.secondary">
          <SouthOutlinedIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption" fontWeight={600}>
            از بالا به پایین · قدیمی‌تر → جدیدتر
          </Typography>
        </Stack>
        {startedAt ? (
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
            {formatPersianDateTime(startedAt)}
          </Typography>
        ) : null}
      </Stack>
    </Paper>
  );
}

function ApprovalTimelineSection({
  request,
  entries,
}: {
  request: ReturnType<typeof buildMonitoringApprovalRequest>;
  entries: MonitoringApprovalEntry[];
}) {
  const theme = useTheme();
  const processStartAt = earliestInstant([
    ...entries.map((e) => e.timestamp),
    request.levels[0]?.assignedAt,
  ]);
  const stageEntriesByLevel: Record<number, MonitoringApprovalEntry[]> = {};
  entries
    .filter((e) => e.action !== 'view')
    .forEach((entry) => {
      const idx = resolveEntryLevelIndex(entry);
      if (!stageEntriesByLevel[idx]) stageEntriesByLevel[idx] = [];
      stageEntriesByLevel[idx].push(entry);
    });
  Object.keys(stageEntriesByLevel).forEach((key) => {
    stageEntriesByLevel[Number(key)] = sortEntriesChronologically(stageEntriesByLevel[Number(key)]!);
  });

  return (
    <Stack gap={0}>
      <TimelineStartMarker
        startedAt={processStartAt}
        subtitle="ارسال درخواست و شروع گردش تأیید از این نقطه"
      />
      {request.levels.map((level, i) => {
        const isActive =
          i === request.currentLevel &&
          (request.status === 'in_progress' || request.status === 'returned');
        const LevelIcon = LEVEL_ICONS[level.role] || DomainOutlinedIcon;
        const StatusIcon = STATUS_ICON[level.status] || MoreHorizOutlinedIcon;
        const tone = STATUS_COLORS[level.status] || STATUS_COLORS.waiting;
        const stageEntries = stageEntriesByLevel[i] ?? [];
        const paletteMain =
          level.status === 'waiting'
            ? theme.palette.grey[500]
            : (theme.palette[tone.chip === 'default' ? 'grey' : tone.chip]?.main ?? theme.palette.grey[500]);
        const paletteLight =
          level.status === 'waiting'
            ? theme.palette.grey[300]
            : (theme.palette[tone.chip === 'default' ? 'grey' : tone.chip]?.light ?? theme.palette.grey[300]);

        return (
          <Box key={level.role} sx={{ display: 'flex', gap: 1.5 }}>
            <Stack alignItems="center" sx={{ width: 44, flexShrink: 0 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 2.5,
                  border: 1,
                  borderColor: alpha(paletteMain, 0.35),
                  bgcolor: alpha(paletteMain, 0.1),
                  color: paletteMain,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: isActive ? `0 0 0 2px ${alpha(theme.palette.primary.main, 0.25)}` : undefined,
                }}
              >
                <StatusIcon sx={{ fontSize: 22 }} />
              </Box>
              {i < request.levels.length - 1 && (
                <Box
                  sx={{
                    width: 3,
                    flex: 1,
                    minHeight: 28,
                    mt: 0.5,
                    borderRadius: 1,
                    bgcolor: paletteLight,
                  }}
                />
              )}
            </Stack>

            <Box sx={{ flex: 1, minWidth: 0, pb: 2.5 }}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    border: 1,
                    borderColor: isActive ? 'primary.light' : 'divider',
                    bgcolor: 'background.paper',
                    color: isActive ? 'primary.main' : 'text.secondary',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <LevelIcon sx={{ fontSize: 20 }} />
                </Box>
                <Typography variant="body2" fontWeight={800} color={isActive ? 'primary.main' : 'text.primary'}>
                  {level.label}
                </Typography>
                <Chip
                  size="small"
                  label={APPROVAL_LEVEL_STATUS_FA[level.status]}
                  color={tone.chip}
                  variant={level.status === 'waiting' ? 'outlined' : 'filled'}
                />
              </Stack>

              {stageEntries.length === 0 && level.decidedAt && (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                  {formatPersianDateTime(level.decidedAt)}
                </Typography>
              )}
              {!level.decidedAt && level.assignedAt && level.status === 'pending' && (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                  {`ارجاع در ${formatPersianDateTime(level.assignedAt)}`}
                </Typography>
              )}
              {stageEntries.length === 0 && level.comment && (
                <Paper variant="outlined" sx={{ mt: 1, px: 1.5, py: 1, borderRadius: 2, bgcolor: 'action.hover' }}>
                  <Typography variant="caption" color="text.secondary">
                    {level.comment}
                  </Typography>
                </Paper>
              )}

              {stageEntries.length > 0 && (
                <Stack gap={1} sx={{ mt: 1.5 }}>
                  {stageEntries.map((entry) => {
                    const EntryIcon = ENTRY_ICONS[entry.action] || HistoryOutlinedIcon;
                    const actionLabel = entry.actionLabel || APPROVAL_ENTRY_ACTION_FA[entry.action] || 'ثبت اقدام';
                    return (
                      <Paper key={entry.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
                          <Stack direction="row" alignItems="center" gap={1}>
                            <Box
                              sx={{
                                width: 28,
                                height: 28,
                                borderRadius: 1.5,
                                border: 1,
                                borderColor: 'divider',
                                bgcolor: 'action.hover',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <EntryIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                            </Box>
                            <Chip size="small" label={actionLabel} color="primary" variant="outlined" sx={{ height: 24, fontWeight: 700 }} />
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            {formatPersianDateTime(entry.timestamp)}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, display: 'block' }}>
                          {`توسط ${entry.actorName}`}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            mt: 0.75,
                            display: 'block',
                            px: 1,
                            py: 0.75,
                            borderRadius: 1.5,
                            bgcolor: 'action.hover',
                            color: 'text.primary',
                          }}
                        >
                          {entry.comment || 'برای این اقدام توضیحی ثبت نشده است.'}
                        </Typography>
                      </Paper>
                    );
                  })}
                </Stack>
              )}
            </Box>
          </Box>
        );
      })}

      {request.status === 'approved' && (
        <Alert severity="success" icon={<VerifiedOutlinedIcon />} sx={{ borderRadius: 2.5, fontWeight: 700 }}>
          تایید نهایی شده
        </Alert>
      )}
      {request.status === 'rejected' && (
        <Alert severity="error" icon={<BlockOutlinedIcon />} sx={{ borderRadius: 2.5, fontWeight: 700 }}>
          رد شده
        </Alert>
      )}
      {request.status === 'returned' && (
        <Alert severity="warning" icon={<AssignmentReturnOutlinedIcon />} sx={{ borderRadius: 2.5, fontWeight: 700 }}>
          بازگشت جهت اصلاح
        </Alert>
      )}
    </Stack>
  );
}

export function InternshipFlowTimelinePanel({
  instanceId,
  data,
  caseDetail,
  flowDefName,
  flowLabels,
  loading,
  flowSpecLoading,
  error,
  variant = 'full',
  hideCaseInfo = false,
  embedded = false,
}: {
  instanceId: string | null;
  data: InternshipMonitoringFlowTimelineData | null;
  caseDetail: InternshipMonitoringCaseDetail | null;
  flowDefName: string;
  flowLabels: Record<string, string>;
  loading: boolean;
  flowSpecLoading: boolean;
  error: string | null;
  variant?: 'full' | 'timelineOnly';
  hideCaseInfo?: boolean;
  embedded?: boolean;
}) {
  const theme = useTheme();
  const { getRoleDisplayLabel } = useAuth();
  const [organNames, setOrganNames] = useState<Record<string, string>>({});
  const busy = loading || flowSpecLoading;

  const orgPathsToLoad = useMemo(() => {
    const paths = new Set<string>();
    const schoolPath = String(caseDetail?.summary?.schoolOrgPath ?? '').trim();
    if (schoolPath) paths.add(schoolPath.replace(/^ir2o2/i, 'IR2O2'));
    for (const ev of data?.history ?? []) {
      for (const raw of [ev.actorId, ev.actorRole]) {
        const s = String(raw ?? '').trim();
        if (s.includes('@')) {
          const p = s.split('@').slice(1).join('@').trim();
          if (p) paths.add(p.replace(/^ir2o2/i, 'IR2O2'));
        }
      }
    }
    return [...paths];
  }, [caseDetail, data?.history]);

  useEffect(() => {
    if (!orgPathsToLoad.length) {
      setOrganNames({});
      return;
    }
    let cancelled = false;
    void getOrganNamesByPaths(orgPathsToLoad).then((names) => {
      if (!cancelled) setOrganNames(names);
    });
    return () => {
      cancelled = true;
    };
  }, [orgPathsToLoad.join('|')]);

  const approvalBuildCtx = useMemo(
    () => ({
      organNames,
      roleTitleFromIam: getRoleDisplayLabel,
    }),
    [organNames, getRoleDisplayLabel],
  );

  const flowTitle = flowDefName.trim() || internshipFlowTitleFa(data?.flowKey);
  const summary = caseDetail?.summary;
  const periodFa =
    PERIOD_LABELS[String(caseDetail?.periodType ?? '')] ||
    internshipPeriodLocationFa(caseDetail?.periodType, caseDetail?.locationScope, caseDetail?.courseRoute);
  const locationFa = LOCATION_LABELS[String(caseDetail?.locationScope ?? '')] || '';
  const [majorDisplay, setMajorDisplay] = useState('');

  useEffect(() => {
    const raw = String(summary?.major ?? '').trim();
    if (!raw) {
      setMajorDisplay('');
      return;
    }
    if (!/^\d+$/.test(raw)) {
      setMajorDisplay(raw);
      return;
    }
    let cancelled = false;
    void ensureMajorDisplayLoaded(raw).then((display) => {
      if (!cancelled) setMajorDisplay(display);
    });
    return () => {
      cancelled = true;
    };
  }, [summary?.major]);

  const approvalRequest = caseDetail ? buildMonitoringApprovalRequest(caseDetail, data) : null;
  const approvalEntries = caseDetail
    ? buildMonitoringApprovalEntries(caseDetail, data, approvalBuildCtx)
    : [];
  const approvalSummary = approvalRequest && caseDetail
    ? buildMonitoringApprovalSummary(approvalRequest, caseDetail, approvalEntries)
    : null;
  const visibleEntries = approvalEntries.filter((e) => e.action !== 'recall_failed');
  const latestTimestamp =
    visibleEntries.length > 0
      ? visibleEntries[visibleEntries.length - 1]?.timestamp
      : caseDetail?.submittedAt || caseDetail?.createdAt || null;
  const SummaryIcon = approvalSummary ? SUMMARY_ICONS[approvalSummary.icon] || FactCheckOutlinedIcon : FactCheckOutlinedIcon;
  const summaryTone = approvalSummary?.tone ?? 'info';
  const showEngineWarning =
    data?.source === 'unavailable' && visibleEntries.length === 0 && !caseDetail?.submittedAt;

  const canPrintPermit = Boolean(
    caseDetail?.caseId &&
      caseDetail?.itemId &&
      (caseDetail.issuedAt || caseDetail.trackingCode || approvalRequest?.status === 'approved'),
  );

  const timelineSourceLabel =
    data?.source === 'flow_internal'
      ? 'موتور گردش‌کار'
      : data?.source === 'domain_events'
        ? 'رویدادهای پرونده'
        : visibleEntries.length > 0
          ? 'وضعیت مراحل تأیید'
          : 'نامشخص';

  const timelineSection = approvalRequest ? (
    <>
      {showEngineWarning && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          تاریخچهٔ دقیق از موتور گردش‌کار در دسترس نیست؛ نمایش بر اساس وضعیت مراحل تأیید.
        </Alert>
      )}
      <ApprovalTimelineSection request={approvalRequest} entries={visibleEntries} />
    </>
  ) : null;

  if (variant === 'timelineOnly') {
    return (
      <Stack gap={1.5} sx={{ py: embedded ? 0 : 0.5 }}>
        {(busy || error) && (
          <>
            {busy && <LinearProgress />}
            {error && <Alert severity="error">{error}</Alert>}
          </>
        )}
        {!busy && !error && timelineSection}
      </Stack>
    );
  }

  return (
    <Stack gap={2} sx={{ py: 0.5 }}>
      {(busy || error) && (
        <>
          {busy && <LinearProgress />}
          {error && <Alert severity="error">{error}</Alert>}
        </>
      )}

      {approvalSummary && approvalRequest && (
        <>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              bgcolor: SUMMARY_TONE_BG[summaryTone] ?? 'info.50',
              borderColor: alpha(theme.palette[summaryTone]?.main ?? theme.palette.info.main, 0.25),
            }}
          >
            <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={2} flexWrap="wrap">
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  وضعیت فعلی مجوز
                </Typography>
                <Typography variant="h6" fontWeight={900} sx={{ mt: 0.25 }}>
                  {approvalSummary.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {approvalSummary.subtitle}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', lineHeight: 1.7 }}>
                  {approvalSummary.note}
                </Typography>
              </Box>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: alpha(theme.palette[summaryTone]?.main ?? theme.palette.info.main, 0.12),
                  color: `${summaryTone}.main`,
                }}
              >
                <SummaryIcon sx={{ fontSize: 28 }} />
              </Box>
            </Stack>
          </Paper>

          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
            <StatCard
              label="مجموع رویدادها"
              value={toPersianDigits(String(visibleEntries.length))}
              icon={ListAltOutlinedIcon}
            />
            <StatCard
              label="ایجاد"
              value={formatPersianDateTime(caseDetail?.createdAt || caseDetail?.submittedAt)}
              icon={CalendarMonthOutlinedIcon}
            />
            <StatCard
              label="آخرین تغییر"
              value={formatPersianDateTime(latestTimestamp)}
              icon={CalendarMonthOutlinedIcon}
            />
          </Stack>
        </>
      )}

      {!hideCaseInfo && (
        <CaseInfoSection
          flowTitle={flowTitle}
          caseDetail={caseDetail}
          data={data}
          flowLabels={flowLabels}
          periodFa={periodFa}
          locationFa={locationFa}
          summary={summary}
          majorDisplay={majorDisplay || String(summary?.major ?? '')}
        />
      )}

      {approvalRequest && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
            <CheckCircleOutlineIcon color="primary" sx={{ fontSize: 20 }} />
            <Typography variant="subtitle2" fontWeight={800}>
              مراحل تایید و گردش کار
            </Typography>
          </Stack>
          {timelineSection}
        </Paper>
      )}

      {canPrintPermit ? (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: 'success.light',
            bgcolor: 'success.50',
          }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" gap={1.5}>
            <Box>
              <Typography variant="subtitle2" fontWeight={900} color="success.dark">
                مجوز صادرشده — آماده چاپ
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, lineHeight: 1.7 }}>
                مجوز رسمی با QR اعتبارسنجی برای چاپ و استناد اداری
              </Typography>
            </Box>
            <Button
              variant="contained"
              color="success"
              startIcon={<PrintOutlinedIcon />}
              onClick={() =>
                openInternshipPermitPrint({
                  caseId: String(caseDetail?.caseId),
                  itemId: String(caseDetail?.itemId),
                })
              }
              sx={{ alignSelf: { xs: 'stretch', sm: 'center' }, fontWeight: 800 }}
            >
              مشاهده و چاپ مجوز
            </Button>
          </Stack>
        </Paper>
      ) : null}

      <Typography variant="caption" color="text.secondary">
        {`منبع تایم‌لاین: ${timelineSourceLabel}`}
        {data?.flowVersion != null ? ` · نسخه فلو: ${toPersianDigits(String(data.flowVersion))}` : ''}
        {instanceId ? ` · شناسه: ${formatMonitoringDisplayValue(instanceId.slice(0, 8))}…` : ''}
      </Typography>
    </Stack>
  );
}
