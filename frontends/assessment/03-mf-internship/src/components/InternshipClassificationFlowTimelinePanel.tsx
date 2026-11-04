import { useMemo, useState, useEffect } from 'react';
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
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import SouthOutlinedIcon from '@mui/icons-material/SouthOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import type {
  InternshipClassificationMonitoringCaseRow,
  InternshipMonitoringCaseDetail,
  InternshipMonitoringFlowTimelineData,
} from '../api/monitoring';
import {
  WorkflowInfoTile,
  WorkflowStatCard,
  WorkflowTimelineStartMarker,
} from './InternshipWorkflowTimelineUi';
import {
  CLASSIFICATION_PROCESS_STAGES,
  buildClassificationTimelineEvents,
  classificationActionFa,
  classificationActorRoleFa,
  classificationCaseStatusFa,
  classificationEventStageIndex,
  classificationNodeFa,
  classificationStatusRouteLabel,
  pickClassificationCaseFields,
  resolveClassificationActiveStageIndex,
  type ClassificationTimelineEvent,
} from '../utils/internshipClassificationMonitoringTimelineModel';
import { internshipFlowTitleFa } from '../utils/internshipFlowTimelinePresentation';
import { internshipPeriodLocationFa } from '../utils/internshipResetLabels';
import { formatPersianDateTime, earliestInstant, toPersianDigits } from '../utils/persianDigits';
import { ensureMajorDisplayLoaded } from '../utils/majorDisplay';

function ClassificationCaseInfoSection({
  flowTitle,
  fields,
  majorDisplay,
  stageFa,
}: {
  flowTitle: string;
  fields: ReturnType<typeof pickClassificationCaseFields>;
  majorDisplay: string;
  stageFa: string;
}) {
  const statusFa = classificationCaseStatusFa(fields.flowBusinessState || fields.status);
  const periodFa = internshipPeriodLocationFa(fields.periodType, fields.locationScope);
  const isOutside = String(fields.locationScope || '').trim() === 'outside_school';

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
            اطلاعات پرونده
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
            {flowTitle}
            {fields.className ? ` · ${fields.className}` : ''}
          </Typography>
        </Box>
        {statusFa && statusFa !== '—' && (
          <Chip size="small" color="primary" variant="outlined" label={statusFa} sx={{ fontWeight: 700 }} />
        )}
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        <WorkflowInfoTile label="مرحله فعلی" value={stageFa} />
        <WorkflowInfoTile label="کد پیگیری" value={fields.trackingCode} />
        <WorkflowInfoTile label="نام کلاس" value={fields.className} />
        <WorkflowInfoTile label="مدرسه" value={fields.schoolName} />
        <WorkflowInfoTile label="کد مدرسه" value={fields.schoolCode} />
        <WorkflowInfoTile label="استان" value={fields.province} />
        <WorkflowInfoTile label="منطقه" value={fields.region} />
        <WorkflowInfoTile label="پایه" value={fields.grade} />
        <WorkflowInfoTile label="رشته" value={majorDisplay || fields.major} />
        <WorkflowInfoTile label="گروه رشته" value={fields.majorGroup} />
        <WorkflowInfoTile label="سال تحصیلی" value={fields.academicYear} />
        <WorkflowInfoTile label="نوع دوره / محل" value={periodFa} />
        <WorkflowInfoTile
          label="تعداد هنرجو"
          value={fields.studentCount != null ? toPersianDigits(String(fields.studentCount)) : ''}
        />
        <WorkflowInfoTile label="مربی ناظر" value={fields.supervisorName} />
        {isOutside ? <WorkflowInfoTile label="کارشناس کارگاه" value={fields.workshopExpertName} /> : null}
        <WorkflowInfoTile label="کد / مجوز دوره" value={fields.permitNumber} />
        <WorkflowInfoTile label="مدیر هنرستان" value={fields.managerName} />
      </Box>
    </Paper>
  );
}

function ClassificationTimelineEventRow({ ev }: { ev: ClassificationTimelineEvent }) {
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
          <Chip
            size="small"
            label={classificationActionFa(ev.action, ev.actionFa)}
            color="primary"
            variant="outlined"
            sx={{ height: 24, fontWeight: 700 }}
          />
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {formatPersianDateTime(ev.createdAt)}
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, display: 'block' }}>
        {`توسط ${classificationActorRoleFa(ev.actorRole)}`}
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
        {classificationStatusRouteLabel(ev.fromStatus, ev.toStatus)}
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
        {ev.comment || 'برای این اقدام توضیحی ثبت نشده است.'}
      </Typography>
    </Paper>
  );
}

function ClassificationProcessTimeline({
  events,
  activeStage,
  isComplete,
  showStageEvents = true,
}: {
  events: ClassificationTimelineEvent[];
  activeStage: number;
  isComplete: boolean;
  showStageEvents?: boolean;
}) {
  const theme = useTheme();
  const processStartAt = earliestInstant(events.map((e) => e.createdAt));
  const eventsByStage: Record<number, ClassificationTimelineEvent[]> = {};
  CLASSIFICATION_PROCESS_STAGES.forEach((_, idx) => {
    eventsByStage[idx] = [];
  });
  events.forEach((ev) => {
    const idx = classificationEventStageIndex(ev);
    if (!eventsByStage[idx]) eventsByStage[idx] = [];
    eventsByStage[idx]!.push(ev);
  });

  return (
    <Stack gap={0}>
      <WorkflowTimelineStartMarker
        startedAt={processStartAt}
        subtitle={
          showStageEvents
            ? 'از انتخاب مجوز تا تکمیل کلاس‌بندی — رویدادها زیر هر مرحله ثبت می‌شوند'
            : 'از انتخاب مجوز تا تکمیل کلاس‌بندی — جزئیات اقدامات در بخش تاریخچه'
        }
      />

      {CLASSIFICATION_PROCESS_STAGES.map((stage, i) => {
        const done = i < activeStage || (isComplete && i <= activeStage);
        const current = !isComplete && i === activeStage;
        const waiting = i > activeStage;
        const StageIcon = stage.icon;
        const stageEvents = eventsByStage[i] ?? [];
        const isLast = i === CLASSIFICATION_PROCESS_STAGES.length - 1;

        let chipLabel = waiting ? 'در انتظار' : current ? 'در حال انجام' : 'انجام شد';
        let chipColor: 'default' | 'primary' | 'success' | 'secondary' = waiting
          ? 'default'
          : current
            ? 'primary'
            : 'success';
        if (stage.isFinal && isComplete) {
          chipLabel = 'هدف نهایی محقق شد';
          chipColor = 'success';
        } else if (stage.isFinal && current) {
          chipLabel = 'هدف نهایی';
          chipColor = 'secondary';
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
                  boxShadow: current ? `0 0 0 2px ${alpha(theme.palette.primary.main, 0.25)}` : undefined,
                }}
              >
                {done && !current ? <TaskAltOutlinedIcon sx={{ fontSize: 22 }} /> : <StageIcon sx={{ fontSize: 22 }} />}
              </Box>
              {!isLast && (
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
                    borderColor: current ? 'primary.light' : stage.isFinal ? 'secondary.light' : 'divider',
                    bgcolor: 'background.paper',
                    color: current ? 'primary.main' : stage.isFinal ? 'secondary.main' : 'text.secondary',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <StageIcon sx={{ fontSize: 20 }} />
                </Box>
                <Typography
                  variant="body2"
                  fontWeight={800}
                  color={current ? 'primary.main' : stage.isFinal ? 'secondary.main' : 'text.primary'}
                >
                  {stage.title}
                </Typography>
                <Chip
                  size="small"
                  label={chipLabel}
                  color={chipColor}
                  variant={waiting ? 'outlined' : 'filled'}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                {stage.description}
              </Typography>

              {showStageEvents && stageEvents.length > 0 ? (
                <Stack gap={1} sx={{ mt: 1.5 }}>
                  {stageEvents.map((ev) => (
                    <ClassificationTimelineEventRow key={ev.id} ev={ev} />
                  ))}
                </Stack>
              ) : !showStageEvents && stageEvents.length > 0 ? (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                  {`${toPersianDigits(String(stageEvents.length))} رویداد در بخش تاریخچه`}
                </Typography>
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
              {isComplete ? 'هدف نهایی محقق شد: تکمیل کلاس‌بندی' : 'هدف نهایی فرایند: تکمیل کلاس‌بندی'}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35, lineHeight: 1.7 }}>
              {isComplete
                ? 'کلاس ثبت نهایی شده و آماده ادامه مسیر (تخصیص نیروی اداری در صورت نیاز) است.'
                : 'با ثبت نهایی در مرحله خلاصه، کلاس تکمیل می‌شود و رویداد تکمیل در همین مسیر ثبت خواهد شد.'}
            </Typography>
          </Box>
        </Stack>
      </Paper>
    </Stack>
  );
}

export function InternshipClassificationFlowTimelinePanel({
  caseDetail,
  flowData,
  seedRow,
  flowDefName,
  loading,
  flowSpecLoading,
  error,
}: {
  caseDetail: InternshipMonitoringCaseDetail | null;
  flowData: InternshipMonitoringFlowTimelineData | null;
  seedRow?: InternshipClassificationMonitoringCaseRow | null;
  flowDefName: string;
  loading: boolean;
  flowSpecLoading: boolean;
  error: string | null;
}) {
  const busy = loading || flowSpecLoading;
  const flowTitle =
    flowDefName.trim() ||
    internshipFlowTitleFa(flowData?.flowKey || caseDetail?.flowKey) ||
    'فرآیند کلاس‌بندی کارورزی';

  const fields = useMemo(
    () =>
      pickClassificationCaseFields(caseDetail, seedRow
        ? {
            className: seedRow.className,
            schoolName: seedRow.schoolName,
            province: seedRow.province,
            region: seedRow.region,
            grade: seedRow.grade,
            major: seedRow.major,
            periodType: seedRow.periodType,
            locationScope: seedRow.locationScope,
            academicYear: seedRow.academicYear,
            studentCount: seedRow.studentCount,
            trackingCode: seedRow.trackingCode,
            status: seedRow.status,
            currentNode: seedRow.currentNode,
            flowBusinessState: seedRow.flowBusinessState,
            classificationComplete: seedRow.classificationComplete,
            coursePermissionId: seedRow.coursePermissionId,
          }
        : undefined),
    [caseDetail, seedRow],
  );

  const [majorDisplay, setMajorDisplay] = useState('');
  useEffect(() => {
    const raw = String(fields.major ?? '').trim();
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
  }, [fields.major]);

  const events = useMemo(
    () => buildClassificationTimelineEvents(caseDetail, flowData),
    [caseDetail, flowData],
  );

  const activeStage = resolveClassificationActiveStageIndex({
    currentNode: flowData?.currentNode || fields.currentNode,
    status: fields.status,
    classificationComplete: fields.classificationComplete,
    flowBusinessState: fields.flowBusinessState,
    wizardStep: fields.wizardStep,
  });
  const isComplete =
    fields.classificationComplete ||
    (activeStage >= CLASSIFICATION_PROCESS_STAGES.length - 1 &&
      String(fields.status).toLowerCase() === 'active');

  const stageFa =
    classificationNodeFa(flowData?.currentNode || fields.currentNode) ||
    CLASSIFICATION_PROCESS_STAGES[activeStage]?.title ||
    '—';

  const latestTimestamp = events.length ? events[events.length - 1]?.createdAt : caseDetail?.updatedAt || null;

  return (
    <Stack gap={2} sx={{ py: 0.5 }}>
      {(busy || error) && (
        <>
          {busy && <LinearProgress />}
          {error && <Alert severity="error">{error}</Alert>}
        </>
      )}

      {!busy && (
        <>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              bgcolor: isComplete ? 'success.50' : 'info.50',
            }}
          >
            <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={2} flexWrap="wrap">
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  وضعیت فعلی کلاس‌بندی
                </Typography>
                <Typography variant="h6" fontWeight={900} sx={{ mt: 0.25 }}>
                  {isComplete ? 'کلاس‌بندی تکمیل شده' : stageFa}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {fields.className
                    ? `کلاس «${fields.className}» — مسیر تا هدف نهایی تکمیل کلاس‌بندی`
                    : 'مسیر گردش‌کار تا تکمیل کلاس‌بندی'}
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
                  bgcolor: isComplete ? 'success.main' : 'primary.main',
                  color: 'common.white',
                }}
              >
                {isComplete ? <VerifiedOutlinedIcon sx={{ fontSize: 28 }} /> : <FlagOutlinedIcon sx={{ fontSize: 28 }} />}
              </Box>
            </Stack>
          </Paper>

          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
            <WorkflowStatCard
              label="مجموع رویدادها"
              value={toPersianDigits(String(events.length))}
              icon={ListAltOutlinedIcon}
            />
            <WorkflowStatCard
              label="ایجاد"
              value={formatPersianDateTime(caseDetail?.createdAt || seedRow?.createdAt)}
              icon={CalendarMonthOutlinedIcon}
            />
            <WorkflowStatCard
              label="آخرین تغییر"
              value={formatPersianDateTime(latestTimestamp || caseDetail?.updatedAt || seedRow?.updatedAt)}
              icon={CalendarMonthOutlinedIcon}
            />
          </Stack>

          <ClassificationCaseInfoSection
            flowTitle={flowTitle}
            fields={fields}
            majorDisplay={majorDisplay}
            stageFa={stageFa}
          />

          <Accordion defaultExpanded={false} disableGutters elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: '12px !important', '&:before': { display: 'none' } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap sx={{ width: '100%', pr: 1 }}>
                <HistoryOutlinedIcon color="primary" sx={{ fontSize: 20 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    تاریخچه گردش‌کار
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {isComplete
                      ? 'کلاس‌بندی تکمیل شده'
                      : `مرحله فعلی: ${stageFa}`}
                    {latestTimestamp ? ` · آخرین: ${formatPersianDateTime(latestTimestamp)}` : ''}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={`${toPersianDigits(String(events.length))} رویداد`}
                  variant="outlined"
                />
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.5} color="text.secondary" sx={{ mb: 2 }}>
                <SouthOutlinedIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" fontWeight={600}>
                  از بالا به پایین · قدیمی‌تر → جدیدتر
                </Typography>
              </Stack>
              <ClassificationProcessTimeline
                events={events}
                activeStage={activeStage}
                isComplete={isComplete}
              />
            </AccordionDetails>
          </Accordion>
        </>
      )}
    </Stack>
  );
}
