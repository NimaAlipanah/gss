import { useEffect, useState } from 'react';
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
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { openInternshipLocationPrint } from '../api/internship';
import { locationRegistrationStatusFa } from '../api/monitoring';
import {
  DEFAULT_LEVEL_ICONS,
  SUMMARY_ICONS,
  SUMMARY_TONE_BG,
  WorkflowApprovalTimelineSection,
  WorkflowInfoTile,
  WorkflowStatCard,
} from './InternshipWorkflowTimelineUi';
import {
  buildLocationApprovalEntries,
  buildLocationApprovalRequest,
  buildLocationApprovalSummary,
  locationCurrentStageFa,
  type LocationWorkflowDetail,
} from '../utils/internshipLocationMonitoringApprovalModel';
import { formatPersianDateTime, latestInstant, toPersianDigits } from '../utils/persianDigits';
import { ensureMajorDisplayLoaded } from '../utils/majorDisplay';

function LocationCaseInfoSection({
  flowTitle,
  detail,
  stageFa,
}: {
  flowTitle: string;
  detail: LocationWorkflowDetail;
  stageFa: string;
}) {
  const s = detail.summary;
  const statusFa = locationRegistrationStatusFa(detail.status);
  const [majorDisplay, setMajorDisplay] = useState('');

  useEffect(() => {
    const raw = String(s.major ?? '').trim();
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
  }, [s.major]);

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
          <LocationOnOutlinedIcon sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" fontWeight={900}>
            {flowTitle}
          </Typography>
          {s.orgName ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              {s.orgName}
            </Typography>
          ) : null}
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
        <WorkflowInfoTile label="کد پیگیری" value={s.trackingCode} />
        <WorkflowInfoTile label="هنرجو" value={s.studentName} />
        <WorkflowInfoTile label="کد ملی" value={s.nationalId} />
        <WorkflowInfoTile label="مدرسه" value={s.school} />
        <WorkflowInfoTile label="کد مدرسه" value={s.schoolLocalId} />
        <WorkflowInfoTile label="استان" value={s.province} />
        <WorkflowInfoTile label="منطقه" value={s.region} />
        <WorkflowInfoTile label="محل کارورزی" value={s.orgName} />
        <WorkflowInfoTile label="نوع ارگان" value={s.orgTypeFa} />
        <WorkflowInfoTile label="زمینه کاری" value={s.activityField} />
        <WorkflowInfoTile label="پایه" value={s.grade} />
        <WorkflowInfoTile label="رشته / کد رشته" value={majorDisplay || s.major} />
      </Box>
    </Paper>
  );
}

export function InternshipLocationFlowTimelinePanel({
  detail,
  flowDefName,
  loading,
  flowSpecLoading,
  error,
  variant = 'full',
  hideCaseInfo = false,
  embedded = false,
}: {
  detail: LocationWorkflowDetail | null;
  flowDefName: string;
  loading: boolean;
  flowSpecLoading: boolean;
  error: string | null;
  variant?: 'full' | 'timelineOnly';
  hideCaseInfo?: boolean;
  embedded?: boolean;
}) {
  const theme = useTheme();
  const busy = loading || flowSpecLoading;

  const approvalRequest = detail ? buildLocationApprovalRequest(detail) : null;
  const approvalEntries = detail ? buildLocationApprovalEntries(detail) : [];
  const approvalSummary =
    approvalRequest && detail ? buildLocationApprovalSummary(approvalRequest, detail, approvalEntries) : null;
  const visibleEntries = approvalEntries;
  const latestTimestamp = latestInstant([
    detail?.summary.updatedAt,
    ...(visibleEntries.map((e) => e.timestamp)),
    detail?.summary.createdAt,
  ]);
  const SummaryIcon = approvalSummary ? SUMMARY_ICONS[approvalSummary.icon] || CheckCircleOutlineIcon : CheckCircleOutlineIcon;
  const summaryTone = approvalSummary?.tone ?? 'info';
  const flowTitle = flowDefName.trim() || 'فرآیند ثبت محل کارورزی و کارآموزی هنرجو';
  const stageFa = detail
    ? locationCurrentStageFa(detail.status, detail.summary.assignedByManager)
    : '—';
  const canPrint = detail?.status === 'approved';

  const timelineSection = approvalRequest ? (
    <WorkflowApprovalTimelineSection
      request={approvalRequest}
      entries={visibleEntries}
      levelIcons={DEFAULT_LEVEL_ICONS}
    />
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
        {!error && timelineSection}
        {!busy && !error && !timelineSection && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            رویدادی برای نمایش ثبت نشده است.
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

      {approvalSummary && approvalRequest && detail && (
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
                  وضعیت فعلی ثبت محل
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
            <WorkflowStatCard
              label="مجموع رویدادها"
              value={toPersianDigits(String(visibleEntries.length))}
              icon={ListAltOutlinedIcon}
            />
            <WorkflowStatCard
              label="ایجاد"
              value={formatPersianDateTime(detail.summary.createdAt)}
              icon={CalendarMonthOutlinedIcon}
            />
            <WorkflowStatCard
              label="آخرین تغییر"
              value={formatPersianDateTime(latestTimestamp)}
              icon={CalendarMonthOutlinedIcon}
            />
          </Stack>
        </>
      )}

      {detail && !hideCaseInfo && (
        <LocationCaseInfoSection flowTitle={flowTitle} detail={detail} stageFa={stageFa} />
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

      {canPrint && detail ? (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: 'success.light',
            bgcolor: 'success.50',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            justifyContent="space-between"
            gap={1.5}
          >
            <Box>
              <Typography variant="subtitle2" fontWeight={900} color="success.dark">
                رسید تایید — آماده چاپ
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, lineHeight: 1.7 }}>
                رسید رسمی تایید محل کارورزی برای چاپ و استناد اداری
              </Typography>
            </Box>
            <Button
              variant="contained"
              color="success"
              startIcon={<PrintOutlinedIcon />}
              onClick={() => openInternshipLocationPrint(detail.registrationId)}
              sx={{ alignSelf: { xs: 'stretch', sm: 'center' }, fontWeight: 800 }}
            >
              مشاهده و چاپ رسید
            </Button>
          </Stack>
        </Paper>
      ) : null}

      {detail ? (
        <Typography variant="caption" color="text.secondary">
          {`منبع تایم‌لاین: رویدادهای پرونده · شناسه: ${toPersianDigits(detail.registrationId.slice(0, 8))}…`}
        </Typography>
      ) : null}
    </Stack>
  );
}
