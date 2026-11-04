import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import ReplayIcon from '@mui/icons-material/Replay';
import { listExpertKartablMerged, type PermissionItem, type TimingPermissionCase } from '../api/internship';
import { useAuth } from '../context/AuthContext';
import { BRANCH_LABELS, LOCATION_LABELS, PERIOD_LABELS } from '../constants';
import { openInternshipReviewDecision } from '../legacy/InternshipReviewDecisionController';
import { reviewStageKeyFromStageNumber } from '../utils/internshipReviewStage';
import { kartablStageLabel, reviewStagesForActiveRole } from '../utils/internshipFlowCatalogAccess';

type Decision = 'approve' | 'reject' | 'return';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Grid item xs={6} md={3}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600}>
        {value || '—'}
      </Typography>
    </Grid>
  );
}

export function KartablPage() {
  const qc = useQueryClient();
  const { activeRole, flowCatalog, roleTitleBySpec } = useAuth();
  const expertStage = reviewStagesForActiveRole(flowCatalog, activeRole)[0] ?? null;
  const { data, isLoading, error } = useQuery({
    queryKey: ['internship', 'kartabl', activeRole ?? ''],
    queryFn: listExpertKartablMerged,
  });
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);

  useEffect(() => {
    const onDone = () => {
      void qc.invalidateQueries({ queryKey: ['internship', 'kartabl'] });
      setFeedback({ type: 'success', msg: 'تصمیم با موفقیت ثبت شد.' });
    };
    window.addEventListener('internship:review-decision-done', onDone);
    return () => window.removeEventListener('internship:review-decision-done', onDone);
  }, [qc]);

  const openReview = (caseId: string, it: PermissionItem, decision: Decision) => {
    openInternshipReviewDecision({
      caseId,
      itemId: it.id,
      action: decision,
      reviewStage:
        reviewStageKeyFromStageNumber(Number(it.currentStage || 1), flowCatalog) ?? undefined,
    });
  };

  const cases = data ?? [];

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} gutterBottom>
        کارتابل بررسی مجوز
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {expertStage
          ? `کارتابل ${kartablStageLabel(expertStage, roleTitleBySpec)} — فرم بررسی از موتور گردش‌کار`
          : 'پرونده‌هایی که در مرحلهٔ بررسی شما قرار دارند — فرم بررسی از موتور گردش‌کار'}
      </Typography>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 2 }} onClose={() => setFeedback(null)}>
          {feedback.msg}
        </Alert>
      )}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Typography color="error">{(error as Error).message}</Typography>
      ) : cases.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
          <Typography>کارتابل شما خالی است.</Typography>
        </Box>
      ) : (
        <Stack spacing={2}>
          {cases.map((c: TimingPermissionCase) => (
            <Card key={c.id}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700}>
                  {c.case_title} — {c.school}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {c.province} / {c.region} — مدیر: {c.manager_name}
                </Typography>
                <Stack spacing={1.5}>
                  {c.items.map((it: PermissionItem) => {
                    const plan = it.operationalPlan || {};
                    return (
                      <Box
                        key={it.id}
                        sx={{
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 1.5,
                          p: 2,
                        }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{ mb: 1, flexWrap: 'wrap', gap: 1 }}
                        >
                          <Typography variant="body1" fontWeight={700}>
                            {plan.title || it.major || 'مجوز'}
                          </Typography>
                          <Chip size="small" label={`مرحله ${it.currentStage}`} variant="outlined" />
                        </Stack>

                        <Grid container spacing={1.5} sx={{ mb: 1 }}>
                          <Field label="شیوه اجرای دوره" value={PERIOD_LABELS[it.periodType] || it.periodType} />
                          <Field
                            label="محل اجرا"
                            value={LOCATION_LABELS[it.locationScope] || it.locationScope}
                          />
                          <Field
                            label="شاخه / رشته"
                            value={`${BRANCH_LABELS[String(it.majorBranch)] || it.majorBranch || '—'} / ${
                              it.major || '—'
                            }`}
                          />
                          <Field label="پایه" value={it.grade ? `پایه ${it.grade}` : '—'} />
                          <Field label="ساعت دوره" value={it.courseHours ? `${it.courseHours} ساعت` : '—'} />
                          <Field
                            label="زمان‌بندی"
                            value={
                              plan.startDate && plan.endDate
                                ? `${plan.startDate} تا ${plan.endDate}`
                                : '—'
                            }
                          />
                        </Grid>

                        {plan.description && (
                          <>
                            <Divider sx={{ my: 1 }} />
                            <Typography variant="caption" color="text.secondary">
                              توضیحات برنامهٔ عملیاتی
                            </Typography>
                            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                              {plan.description}
                            </Typography>
                          </>
                        )}

                        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                          <Button
                            size="small"
                            color="success"
                            variant="contained"
                            startIcon={<CheckCircleOutlineIcon />}
                            onClick={() => openReview(c.id, it, 'approve')}
                          >
                            تایید
                          </Button>
                          <Button
                            size="small"
                            color="warning"
                            variant="outlined"
                            startIcon={<ReplayIcon />}
                            onClick={() => openReview(c.id, it, 'return')}
                          >
                            بازگشت برای اصلاح
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            startIcon={<HighlightOffIcon />}
                            onClick={() => openReview(c.id, it, 'reject')}
                          >
                            رد
                          </Button>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
