import {
  Alert,
  Box,
  Chip,
  Paper,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import AssignmentReturnOutlinedIcon from '@mui/icons-material/AssignmentReturnOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DomainOutlinedIcon from '@mui/icons-material/DomainOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import MoreHorizOutlinedIcon from '@mui/icons-material/MoreHorizOutlined';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import ReplayOutlinedIcon from '@mui/icons-material/ReplayOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import SouthOutlinedIcon from '@mui/icons-material/SouthOutlined';
import SupervisorAccountOutlinedIcon from '@mui/icons-material/SupervisorAccountOutlined';
import SyncAltOutlinedIcon from '@mui/icons-material/SyncAltOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import type { SvgIconComponent } from '@mui/icons-material';
import {
  APPROVAL_ENTRY_ACTION_FA,
  APPROVAL_LEVEL_STATUS_FA,
  type ApprovalLevelStatus,
  type MonitoringApprovalEntry,
  type MonitoringApprovalRequest,
  formatMonitoringDisplayValue,
} from '../utils/internshipMonitoringApprovalModel';
import { compareInstantsAsc, earliestInstant, formatPersianDateTime } from '../utils/persianDigits';

export const DEFAULT_LEVEL_ICONS: Record<string, SvgIconComponent> = {
  region_expert: MapOutlinedIcon,
  province_expert: DomainOutlinedIcon,
  hq: ApartmentOutlinedIcon,
  student: PersonOutlinedIcon,
  manager: SupervisorAccountOutlinedIcon,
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
  { chip: 'success' | 'error' | 'warning' | 'info' | 'default' }
> = {
  approved: { chip: 'success' },
  rejected: { chip: 'error' },
  returned: { chip: 'warning' },
  pending: { chip: 'info' },
  viewed: { chip: 'info' },
  waiting: { chip: 'default' },
};

export const ENTRY_ICONS: Record<string, SvgIconComponent> = {
  created: NoteAddOutlinedIcon,
  submit: SendOutlinedIcon,
  resubmit: ReplayOutlinedIcon,
  approve: TaskAltOutlinedIcon,
  reject: CancelOutlinedIcon,
  return: AssignmentReturnOutlinedIcon,
  recall: ReplayOutlinedIcon,
};

export const SUMMARY_TONE_BG: Record<string, string> = {
  info: 'info.50',
  success: 'success.50',
  error: 'error.50',
  warning: 'warning.50',
};

export const SUMMARY_ICONS: Record<string, SvgIconComponent> = {
  verified: VerifiedOutlinedIcon,
  cancel: CancelOutlinedIcon,
  assignment_return: AssignmentReturnOutlinedIcon,
  sync_alt: SyncAltOutlinedIcon,
  fact_check: FactCheckOutlinedIcon,
};

export function WorkflowInfoTile({ label, value }: { label: string; value: string }) {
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

export function WorkflowStatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: SvgIconComponent;
}) {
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

export function WorkflowTimelineStartMarker({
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

export function WorkflowApprovalTimelineSection({
  request,
  entries,
  levelIcons = DEFAULT_LEVEL_ICONS,
}: {
  request: MonitoringApprovalRequest;
  entries: MonitoringApprovalEntry[];
  levelIcons?: Record<string, SvgIconComponent>;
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
      <WorkflowTimelineStartMarker
        startedAt={processStartAt}
        subtitle="ارسال درخواست و شروع گردش تأیید از این نقطه"
      />
      {request.levels.map((level, i) => {
        const isActive =
          i === request.currentLevel &&
          (request.status === 'in_progress' || request.status === 'returned');
        const LevelIcon = levelIcons[level.role] || DomainOutlinedIcon;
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
          <Box key={`${level.role}-${i}`} sx={{ display: 'flex', gap: 1.5 }}>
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
