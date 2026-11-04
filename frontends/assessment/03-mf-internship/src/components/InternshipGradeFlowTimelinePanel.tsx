import { useMemo } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import SouthOutlinedIcon from '@mui/icons-material/SouthOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import {
  WorkflowInfoTile,
  WorkflowStatCard,
  WorkflowTimelineStartMarker,
} from './InternshipWorkflowTimelineUi';
import {
  GRADE_PROCESS_STAGES,
  buildGradeTimelineEvents,
  formatPersianDateTime,
  gradeActorRoleFa,
  gradeEventDetailText,
  gradeProcessStartedAt,
  gradeStatusRouteLabel,
  resolveGradeActiveStageIndex,
  type GradeTimelineEvent,
  type GradeWorkflowDetail,
} from '../utils/internshipGradeWorkflowTimelineModel';
import { internshipFlowTitleFa } from '../utils/internshipFlowTimelinePresentation';
import { toPersianDigits } from '../utils/persianDigits';

function GradeTimelineEventRow({ ev }: { ev: GradeTimelineEvent }) {
  const actionFa = ev.actionFa || ev.actionLabel || 'ثبت اقدام';
  return (
    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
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
            <HistoryOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          </Box>
          <Chip size="small" label={actionFa} color="primary" variant="outlined" sx={{ height: 24, fontWeight: 700 }} />
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {formatPersianDateTime(ev.createdAt)}
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, display: 'block' }}>
        {`توسط ${ev.actorRoleFa || gradeActorRoleFa(ev.actorRole)}`}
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
          color: 'text.secondary',
        }}
      >
        {gradeStatusRouteLabel(ev.fromStatus, ev.toStatus)}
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
        {gradeEventDetailText(ev)}
      </Typography>
    </Paper>
  );
}

function GradeProcessTimeline({
  events,
  activeStage,
  isComplete,
}: {
  events: GradeTimelineEvent[];
  activeStage: number;
  isComplete: boolean;
}) {
  const theme = useTheme();
  const processStartAt = gradeProcessStartedAt(events);
  const eventsByStage: Record<number, GradeTimelineEvent[]> = {};
  GRADE_PROCESS_STAGES.forEach((_, idx) => {
    eventsByStage[idx] = [];
  });
  events.forEach((ev) => {
    const idx = ev.stageIndex;
    if (!eventsByStage[idx]) eventsByStage[idx] = [];
    eventsByStage[idx]!.push(ev);
  });

  const startEvent = events.find((e) => String(e.action).toLowerCase() === 'flow_started');
  const startSubtitle = startEvent
    ? `${startEvent.actionFa || 'شروع فرایند'} — ${startEvent.actorRoleFa || gradeActorRoleFa(startEvent.actorRole)}`
    : 'نقطه شروع بر اساس نقش اولین اقدام‌کننده (مربی، کارشناس، یا مدیر) مشخص می‌شود';

  return (
    <Stack gap={0}>
      <WorkflowTimelineStartMarker startedAt={processStartAt} subtitle={startSubtitle} />

      {GRADE_PROCESS_STAGES.map((stage, i) => {
        const done = i < activeStage || (isComplete && i <= activeStage);
        const current = !isComplete && i === activeStage;
        const waiting = i > activeStage;
        const StageIcon = stage.icon;
        const stageEvents = eventsByStage[i] ?? [];
        const isLast = i === GRADE_PROCESS_STAGES.length - 1;

        let chipLabel = waiting ? 'در انتظار' : current ? 'در حال انجام' : 'انجام شد';
        let chipColor: 'default' | 'primary' | 'success' | 'secondary' = waiting
          ? 'default'
          : current
            ? 'primary'
            : 'success';
        if (stage.isFinal && isComplete) {
          chipLabel = 'هدف نهایی محقق شد';
          chipColor = 'success';
        }

        const paletteMain = waiting
          ? theme.palette.grey[500]
          : current
            ? theme.palette.primary.main
            : theme.palette.success.main;
        const paletteLight = waiting
          ? theme.palette.grey[300]
          : current
            ? theme.palette.primary.light
            : theme.palette.success.light;

        return (
          <Box key={stage.key} sx={{ display: 'flex', gap: 1.5 }}>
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
                }}
              >
                {done && !current ? <TaskAltOutlinedIcon sx={{ fontSize: 22 }} /> : <StageIcon sx={{ fontSize: 22 }} />}
              </Box>
              {!isLast && (
                <Box sx={{ width: 3, flex: 1, minHeight: 28, mt: 0.5, borderRadius: 1, bgcolor: paletteLight }} />
              )}
            </Stack>

            <Box sx={{ flex: 1, minWidth: 0, pb: 2.5 }}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap>
                <Typography variant="body2" fontWeight={800} color={current ? 'primary.main' : 'text.primary'}>
                  {stage.title}
                </Typography>
                <Chip size="small" label={chipLabel} color={chipColor} variant={waiting ? 'outlined' : 'filled'} />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                {stage.description}
              </Typography>

              {stageEvents.length > 0 ? (
                <Stack gap={1} sx={{ mt: 1.5 }}>
                  {stageEvents.map((ev) => (
                    <GradeTimelineEventRow key={ev.id} ev={ev} />
                  ))}
                </Stack>
              ) : waiting ? (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                  هنوز رویدادی در این مرحله ثبت نشده است.
                </Typography>
              ) : null}
            </Box>
          </Box>
        );
      })}

      <Paper
        variant="outlined"
        sx={{
          mt: 0.5,
          p: 1.5,
          borderRadius: 2.5,
          borderColor: isComplete ? 'success.light' : 'primary.light',
          bgcolor: isComplete ? 'success.50' : alpha(theme.palette.primary.main, 0.04),
        }}
      >
        <Stack direction="row" alignItems="flex-start" gap={1.25}>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              bgcolor: isComplete ? 'success.main' : 'primary.main',
              color: 'common.white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {isComplete ? <VerifiedOutlinedIcon sx={{ fontSize: 20 }} /> : <FlagOutlinedIcon sx={{ fontSize: 20 }} />}
          </Box>
          <Box>
            <Typography variant="body2" fontWeight={800} color={isComplete ? 'success.dark' : 'primary.dark'}>
              {isComplete ? 'هدف نهایی محقق شد: تأیید و ثبت نهایی نمرات' : 'هدف نهایی: تأیید مدیر و صدور گواهینامه'}
            </Typography>
          </Box>
        </Stack>
      </Paper>
    </Stack>
  );
}

export function InternshipGradeFlowTimelinePanel({
  detail,
  flowDefName,
  loading,
  flowSpecLoading,
  error,
  variant = 'full',
  embedded = false,
}: {
  detail: GradeWorkflowDetail | null;
  flowDefName: string;
  loading: boolean;
  flowSpecLoading: boolean;
  error: string | null;
  variant?: 'full' | 'timelineOnly';
  embedded?: boolean;
}) {
  const busy = loading || flowSpecLoading;
  const flowTitle =
    flowDefName.trim() ||
    internshipFlowTitleFa(detail?.flowKey) ||
    'فرآیند ثبت نمره شایستگی';

  const events = useMemo(() => buildGradeTimelineEvents(detail), [detail]);
  const activeStage = resolveGradeActiveStageIndex({
    status: detail?.status || 'not_started',
    currentNode: detail?.currentNode,
    events: detail?.events,
  });
  const isComplete = String(detail?.status || '').toLowerCase() === 'manager_approved';
  const summary = detail?.summary || {};
  const latestTimestamp = events.length ? events[events.length - 1]?.createdAt : null;

  if (variant === 'timelineOnly') {
    return (
      <Stack gap={1.5} sx={{ py: embedded ? 0 : 0.5 }}>
        {(busy || error) && (
          <>
            {busy && <LinearProgress />}
            {error && <Alert severity="error">{error}</Alert>}
          </>
        )}
        {!busy && !error && events.length > 0 && (
          <GradeProcessTimeline events={events} activeStage={activeStage} isComplete={isComplete} />
        )}
        {!busy && !error && events.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            هنوز رویدادی برای این کلاس ثبت نشده است. با اولین ذخیره یا شروع ثبت نمره، تاریخچه اینجا نمایش داده می‌شود.
          </Typography>
        )}
      </Stack>
    );
  }

  return (
    <Stack gap={2} sx={{ py: embedded ? 0 : 0.5 }}>
      {(busy || error) && (
        <>
          {busy && <LinearProgress />}
          {error && <Alert severity="error">{error}</Alert>}
        </>
      )}

      {!busy && (
        <>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: isComplete ? 'success.50' : 'info.50' }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              وضعیت فعلی ثبت نمره
            </Typography>
            <Typography variant="h6" fontWeight={900} sx={{ mt: 0.25 }}>
              {detail?.statusLabel || '—'}
            </Typography>
          </Paper>

          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
            <WorkflowStatCard
              label="مجموع رویدادها"
              value={toPersianDigits(String(events.length))}
              icon={ListAltOutlinedIcon}
            />
            <WorkflowStatCard
              label="آخرین تغییر"
              value={formatPersianDateTime(latestTimestamp)}
              icon={HistoryOutlinedIcon}
            />
          </Stack>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'action.hover' }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 1.5,
              }}
            >
              <WorkflowInfoTile label="نام کلاس" value={String(summary.className || '')} />
              <WorkflowInfoTile label="کد پیگیری" value={String(summary.trackingCode || '')} />
              <WorkflowInfoTile
                label="پیشرفت ثبت"
                value={
                  summary.studentCount != null
                    ? `${toPersianDigits(String(summary.studentsCompleteCount ?? 0))} از ${toPersianDigits(String(summary.studentCount))} هنرجو`
                    : ''
                }
              />
              <WorkflowInfoTile label="مربی ناظر" value={String(summary.supervisorName || '')} />
            </Box>
          </Paper>

          <Accordion
            defaultExpanded
            disableGutters
            elevation={0}
            sx={{ border: 1, borderColor: 'divider', borderRadius: '12px !important', '&:before': { display: 'none' } }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ width: '100%', pr: 1 }}>
                <HistoryOutlinedIcon color="primary" sx={{ fontSize: 20 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    تاریخچه گردش‌کار — {flowTitle}
                  </Typography>
                </Box>
                <Chip size="small" label={`${toPersianDigits(String(events.length))} رویداد`} variant="outlined" />
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.5} color="text.secondary" sx={{ mb: 2 }}>
                <SouthOutlinedIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" fontWeight={600}>
                  از بالا به پایین · قدیمی‌تر → جدیدتر
                </Typography>
              </Stack>
              <GradeProcessTimeline events={events} activeStage={activeStage} isComplete={isComplete} />
            </AccordionDetails>
          </Accordion>
        </>
      )}
    </Stack>
  );
}
