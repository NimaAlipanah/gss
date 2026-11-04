import {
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
import AssignmentIndOutlinedIcon from '@mui/icons-material/AssignmentIndOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import {
  DEFAULT_LEVEL_ICONS,
  SUMMARY_ICONS,
  SUMMARY_TONE_BG,
  WorkflowApprovalTimelineSection,
  WorkflowInfoTile,
  WorkflowStatCard,
} from './InternshipWorkflowTimelineUi';
import {
  buildStaffAssignmentApprovalEntries,
  buildStaffAssignmentApprovalRequest,
  buildStaffAssignmentApprovalSummary,
  staffAssignmentCurrentStageFa,
  staffAssignmentHourCapLabel,
  staffAssignmentProcessStartedAt,
  type StaffAssignmentWorkflowDetail,
} from '../utils/internshipStaffAssignmentMonitoringTimelineModel';
import { internshipStaffAssignmentStatusFa } from '../utils/internshipResetLabels';
import { formatPersianDateTime, latestInstant, toPersianDigits } from '../utils/persianDigits';

function StaffCaseInfoSection({
  flowTitle,
  detail,
  stageFa,
}: {
  flowTitle: string;
  detail: StaffAssignmentWorkflowDetail;
  stageFa: string;
}) {
  const s = detail.summary;
  const statusFa = internshipStaffAssignmentStatusFa(detail.status);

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
          <AssignmentIndOutlinedIcon sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" fontWeight={900}>
            {flowTitle}
          </Typography>
          {s.school ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              {s.school}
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
        <WorkflowInfoTile label="مدرسه" value={s.school} />
        <WorkflowInfoTile label="استان" value={s.province} />
        <WorkflowInfoTile label="منطقه" value={s.region} />
        <WorkflowInfoTile
          label="سال تحصیلی"
          value={s.academicYear ? toPersianDigits(s.academicYear) : ''}
        />
        <WorkflowInfoTile label="سقف ساعت (تخصیص / کل)" value={staffAssignmentHourCapLabel(detail)} />
        <WorkflowInfoTile label="شناسه دوره" value={s.coursePermissionId} />
      </Box>
    </Paper>
  );
}

export function InternshipStaffAssignmentFlowTimelinePanel({
  detail,
  flowDefName,
  loading,
  flowSpecLoading,
  error,
  variant = 'full',
  hideCaseInfo = false,
  embedded = false,
}: {
  detail: StaffAssignmentWorkflowDetail | null;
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

  const approvalRequest = detail ? buildStaffAssignmentApprovalRequest(detail) : null;
  const approvalEntries = detail ? buildStaffAssignmentApprovalEntries(detail) : [];
  const approvalSummary =
    approvalRequest && detail
      ? buildStaffAssignmentApprovalSummary(approvalRequest, detail, approvalEntries)
      : null;
  const latestTimestamp = latestInstant([
    detail?.summary.updatedAt,
    ...(approvalEntries.map((e) => e.timestamp)),
    detail?.summary.createdAt,
    staffAssignmentProcessStartedAt(detail),
  ]);
  const SummaryIcon = approvalSummary
    ? SUMMARY_ICONS[approvalSummary.icon] || CheckCircleOutlineIcon
    : CheckCircleOutlineIcon;
  const summaryTone = approvalSummary?.tone ?? 'info';
  const flowTitle = flowDefName.trim() || 'فرآیند تخصیص نیروی اداری دوره';
  const stageFa = detail
    ? staffAssignmentCurrentStageFa(detail.status, detail.currentNode)
    : '—';

  const timelineSection = approvalRequest ? (
    <WorkflowApprovalTimelineSection
      request={approvalRequest}
      entries={approvalEntries}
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
                  وضعیت فعلی تخصیص نیروی اداری
                </Typography>
                <Typography variant="h6" fontWeight={900} sx={{ mt: 0.25 }}>
                  {approvalSummary.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {approvalSummary.subtitle}
                  {approvalSummary.note ? ` — ${approvalSummary.note}` : ''}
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
                  bgcolor: `${summaryTone}.main`,
                  color: 'common.white',
                }}
              >
                <SummaryIcon sx={{ fontSize: 28 }} />
              </Box>
            </Stack>
          </Paper>

          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
            <WorkflowStatCard
              label="مجموع رویدادها"
              value={toPersianDigits(String(approvalEntries.length))}
              icon={ListAltOutlinedIcon}
            />
            <WorkflowStatCard
              label="شروع"
              value={formatPersianDateTime(staffAssignmentProcessStartedAt(detail))}
              icon={CalendarMonthOutlinedIcon}
            />
            <WorkflowStatCard
              label="آخرین تغییر"
              value={formatPersianDateTime(latestTimestamp)}
              icon={CalendarMonthOutlinedIcon}
            />
          </Stack>

          {!hideCaseInfo ? (
            <StaffCaseInfoSection flowTitle={flowTitle} detail={detail} stageFa={stageFa} />
          ) : null}

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 2 }} flexWrap="wrap">
              <Typography variant="subtitle2" fontWeight={800}>
                مسیر گردش‌کار (۲ مرحله)
              </Typography>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                مدیر هنرستان → کارشناس منطقه
              </Typography>
            </Stack>
            {timelineSection}
          </Paper>
        </>
      )}

      {!busy && !error && !approvalSummary && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
          رویدادی برای نمایش ثبت نشده است.
        </Typography>
      )}
    </Stack>
  );
}
