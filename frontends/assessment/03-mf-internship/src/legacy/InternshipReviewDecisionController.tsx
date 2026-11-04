/**
 * فرم بررسی داینامیک (از Flow Studio) برای تصمیم کارشناس در کارتابل مجوز.
 * محتوای فرم از flow-runtime خوانده می‌شود؛ این کامپوننت فقط ظاهر مدال + __reviewDecision را ست می‌کند.
 */
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { DynamicFormWithSubmit, ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { decideItem } from '../api/internship';
import { invalidateTimingCasesCache } from './timingCasesCache';
import {
  rememberTimingOutboxEntry,
  refreshLegacyTimingPermissionModels,
} from './timingOutboxCache';
import {
  getFormSpec,
  type ReviewStageKey,
} from '../api/flowRuntime';
import {
  FALLBACK_REVIEW_FORM_KEY_BY_STAGE,
  resolveReviewStage,
  reviewFormKeyForStage,
} from '../utils/internshipFlowCatalogAccess';
import { ReviewDecisionSummaryCard } from '../components/ReviewDecisionSummaryCard';
import { ReviewDecisionFormPanel } from '../components/ReviewDecisionFormPanel';
import {
  resolveReviewDecisionSummary,
  resolveReviewStageFromCaseItem,
  type ReviewDecisionSummary,
} from '../utils/internshipReviewDecisionContext';
import {
  REVIEW_DECISION_VALUE,
  commentFromReviewValues,
  initialValuesForReviewDecision,
  type ReviewDecisionAction,
} from '../utils/internshipReviewFormPresentation';
import { reviewStageKeyFromRole, reviewStageLabel } from '../utils/internshipReviewStage';

const OPEN_EVENT = 'internship:open-review-decision';
const DONE_EVENT = 'internship:review-decision-done';

type OpenDetail = {
  caseId: string;
  itemId: string;
  /** همهٔ آیتم‌های انتخاب‌شده برای اقدام دسته‌ای */
  itemIds?: string[];
  /** مرحلهٔ بررسی — region | province | hq */
  reviewStage?: ReviewStageKey;
  action: ReviewDecisionAction;
};

function resolveTargetItemIds(detail: OpenDetail | null): string[] {
  if (!detail) return [];
  const fromBulk = (detail.itemIds ?? []).map(String).filter(Boolean);
  if (fromBulk.length) return [...new Set(fromBulk)];
  const single = String(detail.itemId || '').trim();
  return single ? [single] : [];
}

const ACTION_LABEL: Record<ReviewDecisionAction, string> = {
  approve: 'تأیید',
  reject: 'رد قطعی',
  return: 'بازگردانی',
};

const ACTION_COLOR: Record<ReviewDecisionAction, 'success' | 'error' | 'warning'> = {
  approve: 'success',
  reject: 'error',
  return: 'warning',
};

function canWriteTimingKartablFromLegacy(): boolean {
  const api = (window as unknown as {
    __INTERNSHIP_MODULE_ACCESS_API__?: {
      ready?: boolean;
      canWriteRoute?: (route: string, roleKey: string) => boolean;
    };
  }).__INTERNSHIP_MODULE_ACCESS_API__;
  const legacyRole = (
    window as unknown as { __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: { role?: string } } } } }
  ).__INTERNSHIP__?.Store?.get?.()?.currentUser?.role;
  const roleKey = String(legacyRole || '');
  if (!api?.ready || typeof api.canWriteRoute !== 'function') return false;
  return api.canWriteRoute('timing-approvals', roleKey);
}

export function InternshipReviewDecisionController() {
  const auth = useContext(AuthContext);
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<OpenDetail | null>(null);
  const [summary, setSummary] = useState<ReviewDecisionSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formDoc, setFormDoc] = useState<Awaited<ReturnType<typeof getFormSpec>> | null>(null);
  const [activeReviewStage, setActiveReviewStage] = useState<ReviewStageKey | null>(null);

  const loadForm = useCallback(
    async (st: ReviewStageKey) => {
      setLoading(true);
      setError(null);
      try {
        const catalog = auth?.flowCatalog ?? null;
        const reviewStage = resolveReviewStage(catalog, st);
        const key =
          reviewFormKeyForStage(catalog, reviewStage) ||
          reviewFormKeyForStage(catalog, st) ||
          FALLBACK_REVIEW_FORM_KEY_BY_STAGE[st];
        const doc = await getFormSpec(key, undefined, { latestAnyVersion: true });
        setFormDoc(doc);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'بارگذاری فرم بررسی ناموفق بود');
        setFormDoc(null);
      } finally {
        setLoading(false);
      }
    },
    [auth?.flowCatalog],
  );

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const d = (ev as CustomEvent<OpenDetail>).detail;
      if (!d?.caseId || !d?.itemId || !d?.action) return;
      if (!canWriteTimingKartablFromLegacy()) {
        setDetail(null);
        setOpen(false);
        setError('دسترسی شما به کارتابل مجوز فقط مشاهده است و امکان تأیید یا رد وجود ندارد.');
        (
          window as unknown as { __INTERNSHIP__?: { Actions?: { showToast?: (msg: string, type: string) => void } } }
        ).__INTERNSHIP__?.Actions?.showToast?.(
          'دسترسی شما به کارتابل مجوز فقط مشاهده است.',
          'warning',
        );
        return;
      }
      setDetail(d);
      setSummary(resolveReviewDecisionSummary(d.caseId, d.itemId));
      setOpen(true);
      setFormDoc(null);
      setError(null);
      setActiveReviewStage(null);
      const legacyRole = (
        window as unknown as { __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: { role?: string } } } } }
      ).__INTERNSHIP__?.Store?.get?.()?.currentUser?.role;
      const st =
        d.reviewStage ??
        resolveReviewStageFromCaseItem(d.caseId, d.itemId, auth?.flowCatalog) ??
        reviewStageKeyFromRole(auth?.activeRoleKey, auth?.flowCatalog) ??
        reviewStageKeyFromRole(legacyRole, auth?.flowCatalog);
      if (st) {
        setActiveReviewStage(st);
        void loadForm(st);
      } else {
        setError('مرحلهٔ بررسی (منطقه / استان / ستاد) شناسایی نشد.');
      }
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [loadForm, auth?.activeRoleKey, auth?.flowCatalog]);

  const close = () => {
    setOpen(false);
    setDetail(null);
    setSummary(null);
    setError(null);
    setFormDoc(null);
    setActiveReviewStage(null);
  };

  const handleSubmit = async (values: Record<string, unknown>) => {
    if (!detail) return;
    if (!canWriteTimingKartablFromLegacy()) {
      setError('دسترسی شما به کارتابل مجوز فقط مشاهده است.');
      return;
    }
    const targetIds = resolveTargetItemIds(detail);
    if (!targetIds.length) return;

    setSubmitting(true);
    setError(null);
    const comment = commentFromReviewValues(values);
    const payload = {
      ...values,
      decision: REVIEW_DECISION_VALUE[detail.action],
    };

    const failures: Array<{ itemId: string; message: string }> = [];
    let lastSavedCase: Awaited<ReturnType<typeof decideItem>> | null = null;
    try {
      for (const itemId of targetIds) {
        try {
          lastSavedCase = await decideItem(detail.caseId, itemId, detail.action, comment, payload);
        } catch (e) {
          failures.push({
            itemId,
            message: e instanceof Error ? e.message : 'ثبت تصمیم ناموفق بود',
          });
        }
      }

      if (failures.length === targetIds.length) {
        throw new Error(failures[0]?.message || 'ثبت تصمیم ناموفق بود');
      }

      if (lastSavedCase && auth?.user?.id) {
        rememberTimingOutboxEntry(detail.caseId, String(auth.user.id), lastSavedCase, detail.action);
      }

      invalidateTimingCasesCache();
      void refreshLegacyTimingPermissionModels(true);
      window.dispatchEvent(
        new CustomEvent(DONE_EVENT, {
          detail: { ...detail, itemIds: targetIds, failedItemIds: failures.map((f) => f.itemId) },
        }),
      );

      if (failures.length > 0) {
        setError(
          `از ${targetIds.length} مجوز، ${targetIds.length - failures.length} مورد ثبت شد و ${failures.length} مورد ناموفق بود.`,
        );
        return;
      }

      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ثبت تصمیم ناموفق بود');
    } finally {
      setSubmitting(false);
    }
  };

  const formSpec = formDoc?.spec;

  const initialValues = useMemo(() => {
    if (!detail) return {};
    return initialValuesForReviewDecision(detail.action);
  }, [detail]);

  const bulkCount = detail ? resolveTargetItemIds(detail).length : 0;

  if (!auth) return null;

  const action = detail?.action;
  const actionColor = action ? ACTION_COLOR[action] : 'primary';

  return (
    <ThemeProvider storageKey="internship-theme" defaultMode="light">
      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="md"
        dir="rtl"
        PaperProps={{
          sx: {
            borderRadius: 3,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: alpha(theme.palette.divider, 0.9),
          },
        }}
      >
        <Box
          sx={{
            px: 2.5,
            py: 2,
            background: `linear-gradient(135deg, ${alpha(theme.palette[actionColor].main, 0.14)} 0%, ${alpha(theme.palette.background.paper, 1)} 72%)`,
            borderBottom: '1px solid',
            borderColor: alpha(theme.palette.divider, 0.8),
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(theme.palette[actionColor].main, 0.15),
                color: `${actionColor}.main`,
              }}
            >
              <FactCheckOutlinedIcon />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.3 }}>
                {action ? `بررسی مجوز — ${ACTION_LABEL[action]}` : 'بررسی مجوز'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {activeReviewStage
                  ? `${reviewStageLabel(activeReviewStage, auth.flowCatalog)} — `
                  : ''}
                {bulkCount > 1
                  ? `فرم یک‌بار تکمیل می‌شود و برای ${bulkCount} مجوز انتخاب‌شده اعمال می‌گردد.`
                  : 'فرم از موتور گردش‌کار بارگذاری شده — فقط فیلدهای مربوط به این اقدام نمایش داده می‌شوند.'}
              </Typography>
            </Box>
          </Stack>
        </Box>

        <DialogContent sx={{ px: 2.5, py: 2.5, bgcolor: 'grey.50' }}>
          {summary && action ? (
            <ReviewDecisionSummaryCard summary={summary} action={action} bulkCount={bulkCount > 1 ? bulkCount : undefined} />
          ) : null}

          {loading ? (
            <Box sx={{ py: 5, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress size={32} />
            </Box>
          ) : (
            <>
              {error ? (
                <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                  {error}
                </Alert>
              ) : null}
              {formSpec ? (
                <ReviewDecisionFormPanel
                  action={action!}
                  stage={activeReviewStage}
                  stageLabel={
                    activeReviewStage
                      ? reviewStageLabel(activeReviewStage, auth.flowCatalog)
                      : undefined
                  }
                >
                  <DynamicFormWithSubmit
                    formSpec={formSpec as unknown as Parameters<typeof DynamicFormWithSubmit>[0]['formSpec']}
                    initialValues={initialValues}
                    readonly={false}
                    loading={submitting}
                    showHeader={false}
                    flatPaper
                    formPadding={0}
                    showValidationStatus={false}
                    showValidationSummary={false}
                    showActionIcons={false}
                    confirmBeforeLeave={false}
                    validateOnBlur
                    validateOnSubmit
                    submitLabel={action ? `ثبت ${ACTION_LABEL[action]}` : 'ثبت'}
                    cancelLabel="انصراف"
                    onCancel={close}
                    onSubmit={async (values) => {
                      await handleSubmit(values);
                      return { ok: true };
                    }}
                    reviewActions={
                      action
                        ? [
                            {
                              decision: REVIEW_DECISION_VALUE[action],
                              label: `ثبت ${ACTION_LABEL[action]}`,
                              color: ACTION_COLOR[action],
                            },
                          ]
                        : undefined
                    }
                  />
                </ReviewDecisionFormPanel>
              ) : !loading && !error ? (
                <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                  فرم بررسی در دسترس نیست.
                </Typography>
              ) : null}
            </>
          )}
        </DialogContent>
      </Dialog>
    </ThemeProvider>
  );
}

/** فراخوانی از legacy prototype */
export function openInternshipReviewDecision(detail: OpenDetail): void {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail }));
}
