import { Box, Chip, Grid, Paper, Stack, Typography, alpha, useTheme } from '@mui/material';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import type { ReviewDecisionSummary } from '../utils/internshipReviewDecisionContext';
import type { ReviewDecisionAction } from '../utils/internshipReviewFormPresentation';

const ACTION_CHIP: Record<
  ReviewDecisionAction,
  { label: string; color: 'success' | 'error' | 'warning' }
> = {
  approve: { label: 'تأیید', color: 'success' },
  reject: { label: 'رد قطعی', color: 'error' },
  return: { label: 'بازگردانی', color: 'warning' },
};

function SummaryField({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.25 }}>
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.45 }}>
        {value || '—'}
      </Typography>
    </Box>
  );
}

export function ReviewDecisionSummaryCard({
  summary,
  action,
  bulkCount,
}: {
  summary: ReviewDecisionSummary;
  action: ReviewDecisionAction;
  /** تعداد مجوزها در اقدام دسته‌ای */
  bulkCount?: number;
}) {
  const theme = useTheme();
  const chip = ACTION_CHIP[action];

  return (
    <Paper
      elevation={0}
      sx={{
        mb: 2.5,
        overflow: 'hidden',
        border: '1px solid',
        borderColor: alpha(theme.palette.primary.main, 0.18),
        borderRadius: 2.5,
        background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.06)} 0%, ${alpha(theme.palette.background.paper, 0.98)} 55%)`,
      }}
    >
      <Box sx={{ px: 2.25, py: 2 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1.5} flexWrap="wrap">
          <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ minWidth: 0, flex: 1 }}>
            <Box
              sx={{
                mt: 0.25,
                width: 40,
                height: 40,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: 'primary.main',
                flexShrink: 0,
              }}
            >
              <SchoolOutlinedIcon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.35 }}>
                {summary.caseTitle}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                {summary.school}
              </Typography>
              {(summary.region !== '—' || summary.province !== '—') && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  {[summary.province, summary.region].filter((x) => x && x !== '—').join(' · ')}
                </Typography>
              )}
            </Box>
          </Stack>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ justifyContent: 'flex-end' }}>
            <Chip size="small" label={chip.label} color={chip.color} variant="filled" sx={{ fontWeight: 700 }} />
            {bulkCount != null && bulkCount > 1 ? (
              <Chip
                size="small"
                label={`${bulkCount} مجوز انتخاب‌شده`}
                color="info"
                variant="outlined"
                sx={{ fontWeight: 700 }}
              />
            ) : null}
          </Stack>
        </Stack>

        <Grid container spacing={2} sx={{ mt: 1.5 }}>
          <Grid item xs={6} sm={4}>
            <SummaryField label="رشته / پایه" value={`${summary.major} · ${summary.grade}`} />
          </Grid>
          <Grid item xs={6} sm={4}>
            <SummaryField label="شیوه اجرای دوره" value={summary.periodLocation} />
          </Grid>
          <Grid item xs={6} sm={4}>
            <SummaryField label="ساعت دوره" value={summary.courseHours} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <CalendarMonthOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
              <SummaryField label="بازه اجرا" value={summary.dateRange} />
            </Stack>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <PersonOutlineOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
              <SummaryField label="مدیر درخواست‌دهنده" value={summary.managerName} />
            </Stack>
          </Grid>
        </Grid>

        {summary.itemTitle && summary.itemTitle !== summary.caseTitle && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            آیتم: {summary.itemTitle}
          </Typography>
        )}
      </Box>
    </Paper>
  );
}
