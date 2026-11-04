import React, { useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type {
  ValidationRule,
  FormSection,
  FormSpec,
  DynamicFormWithSubmitProps,
  SubmitContext,
  Theme,
} from '../../types';
import {
  validateField, isEmpty, evaluateConditionGroup, applyDependencies, resetRunOnceTracker,
} from '../../helpers';
import {
  validateRowRepeater,
  normalizeRowRepeaterForSubmit,
} from '../../helpers/rowRepeater';
import type { RowRepeaterConfig } from '../../helpers/rowRepeater/types';

type DynamicFormWithSubmitFactoryDeps = {
  BaseBox: React.ComponentType<any>;
  BasePaper: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
  BaseButton: React.ComponentType<any>;
  BaseCircularProgress: React.ComponentType<any>;
  BaseAlert: React.ComponentType<any>;
  BaseStepper: React.ComponentType<any>;
  BaseStep: React.ComponentType<any>;
  BaseStepLabel: React.ComponentType<any>;
  BaseLinearProgress: React.ComponentType<any>;
  useTheme: () => Theme;
  SendIcon: React.ComponentType<any>;
  CloseIcon: React.ComponentType<any>;
  NextIcon: React.ComponentType<any>;
  PrevIcon: React.ComponentType<any>;
  SaveIcon: React.ComponentType<any>;
  DynamicFormRenderer: React.ComponentType<any>;
};

/**
 * وقتی فرم `dir="rtl"` دارد ولی `theme.direction === 'ltr'` است، MUI هنوز start/end را مثل LTR می‌چیند؛
 * با جابه‌جایی startIcon/endIcon جای آیکون با جهت خواندن هم‌خوان می‌شود.
 */
function iconSlotForDirMismatch(
  swap: boolean,
  side: 'beforeLabel' | 'afterLabel',
  icon: ReactNode,
): { startIcon?: ReactNode; endIcon?: ReactNode } {
  if (side === 'beforeLabel') {
    return swap ? { endIcon: icon } : { startIcon: icon };
  }
  return swap ? { startIcon: icon } : { endIcon: icon };
}

export function DynamicFormWithSubmitFactory(deps: DynamicFormWithSubmitFactoryDeps) {
  const {
    BaseBox: Box,
    BasePaper: Paper,
    BaseTypography: Typography,
    BaseButton: Button,
    BaseCircularProgress: CircularProgress,
    BaseAlert: Alert,
    BaseStepper: Stepper,
    BaseStep: Step,
    BaseStepLabel: StepLabel,
    BaseLinearProgress: LinearProgress,
    useTheme,
    SendIcon,
    CloseIcon,
    NextIcon,
    PrevIcon,
    SaveIcon,
    DynamicFormRenderer,
  } = deps;

  return function DynamicFormWithSubmit({
    formSpec,
    initialValues = {},
    onSubmit,
    onCancel,
    onSaveDraft,
    onChange,
    submitLabel = 'ثبت فرم',
    cancelLabel = 'انصراف',
    saveDraftLabel = 'ذخیره پیش‌نویس',
    nextLabel = 'مرحله بعد',
    prevLabel = 'مرحله قبل',
    readonly = false,
    disabled = false,
    loading = false,
    showHeader = true,
    showProgress = false,
    validateOnChange = false,
    validateOnBlur = true,
    validateOnSubmit = true,
    mode = 'single',
    autoSaveDraft = false,
    autoSaveInterval = 30000,
    showValidationSummary = true,
    scrollToErrorOnSubmit = true,
    confirmBeforeLeave = true,
    reviewActions,
    defaultValueContext,
    dataSourceBaseUrl,
    dataSourceGetAuthHeaders,
    flatPaper = false,
    onWizardBeforeNext,
  }: DynamicFormWithSubmitProps) {
    const specMaybe =
      formSpec != null && typeof formSpec === 'object'
        ? (formSpec as unknown as {
          sections?: FormSection[];
          spec?: FormSpec | null;
          settings?: FormSpec['settings'];
          extensions?: FormSpec['extensions'];
        })
        : null;
    const normalizedFormBody: FormSpec =
      specMaybe?.spec && Array.isArray(specMaybe.spec.sections)
        ? (specMaybe.spec as FormSpec)
        : ((formSpec as FormSpec) ?? { key: 'empty', name: 'فرم', sections: [] });
    const resolvedSections = normalizedFormBody.sections ?? [];

    const effectiveShowHeader = normalizedFormBody.settings?.showHeader ?? showHeader;
    const effectiveFlatPaper = normalizedFormBody.settings?.flatPaper ?? flatPaper;
    const theme = useTheme();
    const formDirRaw = normalizedFormBody.settings?.dir;
    const formDir: 'ltr' | 'rtl' =
      formDirRaw === 'ltr' || formDirRaw === 'rtl' ? formDirRaw : 'rtl';
    const swapIconSlots = formDir === 'rtl' && theme.direction !== 'rtl';

    const [values, setValues] = useState<Record<string, unknown>>(initialValues);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [touched, setTouched] = useState<Set<string>>(new Set());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const [submitResult, setSubmitResult] = useState<{ ok: boolean; message: string } | null>(null);
    const [activeStep, setActiveStep] = useState(0);
    const [wizardNextLoading, setWizardNextLoading] = useState(false);
    const [isDirty, setIsDirty] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const submitContextRef = useRef<SubmitContext>({});
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const onSaveDraftRef = useRef(onSaveDraft);
    onSaveDraftRef.current = onSaveDraft;
    const lastOnChangePayloadRef = useRef<string>('');

    const allFields = resolvedSections.flatMap((s) => s.fields ?? []);

    const visibleSections = resolvedSections.filter((section) => {
      if (section.showWhen) {
        return evaluateConditionGroup(section.showWhen, values);
      }
      return true;
    });

    const filledFieldsCount = allFields.filter((field) => !isEmpty(values[field.id])).length;
    const totalFieldsCount = allFields.length;
    const progress = totalFieldsCount > 0 ? (filledFieldsCount / totalFieldsCount) * 100 : 0;

    useEffect(() => {
      if (!confirmBeforeLeave || !isDirty) return;

      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '';
      };

      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [confirmBeforeLeave, isDirty]);

    useEffect(() => {
      if (!autoSaveDraft || !onSaveDraftRef.current || !isDirty) return;

      autoSaveTimerRef.current = setTimeout(async () => {
        try {
          await onSaveDraftRef.current?.(values);
        } catch {
          // Silent fail for auto-save
        }
      }, autoSaveInterval);

      return () => {
        if (autoSaveTimerRef.current) {
          clearTimeout(autoSaveTimerRef.current);
        }
      };
    }, [autoSaveDraft, autoSaveInterval, isDirty, values]);

    const initialValuesSerializedRef = useRef<string>(JSON.stringify(initialValues));
    useEffect(() => {
      const serialized = JSON.stringify(initialValues);
      if (serialized === initialValuesSerializedRef.current) return;
      initialValuesSerializedRef.current = serialized;
      setValues(initialValues);
      setErrors({});
      setTouched(new Set());
      setIsDirty(false);
      setSubmitResult(null);
      setActiveStep(0);
      resetRunOnceTracker();
    }, [initialValues]);

    const handleChange = useCallback((fieldId: string, value: unknown) => {
      setValues((prev) => ({ ...prev, [fieldId]: value }));
      setIsDirty(true);
      setErrors((prev) => {
        if (!prev[fieldId]) return prev;
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }, []);

    const handleBatchChange = useCallback((changes: Record<string, unknown>) => {
      setValues((prev) => ({ ...prev, ...changes }));
      setIsDirty(true);
    }, []);

    useEffect(() => {
      const fn = onChangeRef.current;
      if (!fn) return;
      const isValid = Object.keys(errors).length === 0;
      let serialized: string;
      try {
        const errorsStable = Object.fromEntries(Object.entries(errors).sort(([a], [b]) => a.localeCompare(b)));
        serialized = JSON.stringify({ values, errors: errorsStable });
      } catch {
        serialized = `${String(values)}|${isValid}`;
      }
      if (serialized === lastOnChangePayloadRef.current) return;
      lastOnChangePayloadRef.current = serialized;
      fn(values, isValid);
    }, [values, errors]);

    const validateSingleField = useCallback((field: typeof allFields[0], value: unknown): string | null => {
      const state = applyDependencies(field.id, field.dependencies, {
        visible: !field.hidden,
        enabled: !field.disabled && !field.readonly,
        required: field.required,
        min: typeof field.min === 'number' ? field.min : undefined,
        max: typeof field.max === 'number' ? field.max : undefined,
        options: field.options?.map((o) => (typeof o === 'string' ? o : o.value)),
        validation: field.validation?.rules,
      }, values);

      if (!state.visible) return null;

      const rules: ValidationRule[] = [];

      if (state.required) {
        rules.push({ type: 'required' });
      }

      if (state.validation) {
        rules.push(...state.validation);
      } else if (field.validation?.rules) {
        rules.push(...field.validation.rules);
      }

      if (field.validation?.pattern) {
        rules.push({
          type: 'pattern',
          value: field.validation.pattern,
          message: field.validation.message,
        });
      }

      if (state.min !== undefined) {
        rules.push({ type: 'min', value: state.min });
      }

      if (state.max !== undefined) {
        rules.push({ type: 'max', value: state.max });
      }

      return validateField(rules, value, values);
    }, [values, allFields]);

    const validateFormFields = useCallback((): Record<string, string> => {
      const newErrors: Record<string, string> = {};

      for (const field of allFields) {
        if (field.hidden) continue;

        const state = applyDependencies(field.id, field.dependencies, {
          visible: !field.hidden,
        }, values);

        if (!state.visible) continue;

        const error = validateSingleField(field, values[field.id]);
        if (error) {
          newErrors[field.id] = error;
        }
      }

      const defaultRowSumMessage = 'جمع موجود + تأمین (امانی) + تأمین (خرید) باید برابر نیاز باشد';
      for (const section of resolvedSections) {
        if (section.type !== 'equipment_table' || !section.fields?.length) continue;
        const message = (section as { rowSumValidation?: { message?: string } }).rowSumValidation?.message ?? defaultRowSumMessage;
        for (const field of section.fields) {
          const rowValue = values[field.id] as Record<string, unknown> | undefined;
          if (!rowValue || typeof rowValue !== 'object') continue;
          const needed = Number(rowValue.needed ?? 0) || 0;
          const existing = Number(rowValue.existing ?? 0) || 0;
          const supplyLoan = Number(rowValue.supply_loan ?? 0) || 0;
          const supplyPurchase = Number(rowValue.supply_purchase ?? 0) || 0;
          const sum = existing + supplyLoan + supplyPurchase;
          if (needed > 0 && sum !== needed) {
            newErrors[field.id] = message;
          }
        }
      }

      const rowRepeater = (normalizedFormBody.extensions?.rowRepeater ?? undefined) as RowRepeaterConfig | undefined;
      for (const field of allFields) {
        if (field.hidden || field.type !== 'row-repeater') continue;
        const state = applyDependencies(field.id, field.dependencies, {
          visible: !field.hidden,
        }, values);
        if (!state.visible) continue;
        const rowError = validateRowRepeater(values[field.id], rowRepeater);
        if (rowError) newErrors[field.id] = rowError;
      }

      return newErrors;
    }, [allFields, resolvedSections, values, validateSingleField, normalizedFormBody.extensions, defaultValueContext]);

    const validateSection = useCallback((section: FormSection): Record<string, string> => {
      const sectionErrors: Record<string, string> = {};

      for (const field of section.fields) {
        if (field.hidden) continue;

        const state = applyDependencies(field.id, field.dependencies, {
          visible: !field.hidden,
        }, values);

        if (!state.visible) continue;

        const error = validateSingleField(field, values[field.id]);
        if (error) {
          sectionErrors[field.id] = error;
        }
      }

      return sectionErrors;
    }, [values, validateSingleField]);

    const handleValidate = useCallback((newErrors: Record<string, string>) => {
      setErrors(newErrors);
    }, []);

    const handleFieldBlur = useCallback((fieldId: string) => {
      setTouched((prev) => new Set(prev).add(fieldId));
    }, []);

    const scrollToFirstError = useCallback((errorKeys: string[]) => {
      if (errorKeys.length === 0 || !formRef.current) return;

      const firstErrorId = errorKeys[0];
      const run = () => {
        const element = formRef.current?.querySelector(`[name="${firstErrorId}"], #${CSS.escape(firstErrorId)}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const focusable = element instanceof HTMLElement ? element : (element as HTMLElement).querySelector?.('input, select, textarea, [tabindex]:not([tabindex="-1"])');
          if (focusable && focusable instanceof HTMLElement) (focusable as HTMLElement).focus?.();
        }
      };
      requestAnimationFrame(() => run());
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();

      if (validateOnSubmit) {
        const newErrors = validateFormFields();
        setErrors(newErrors);

        if (Object.keys(newErrors).length > 0) {
          setTouched(new Set(allFields.map((f) => f.id)));

          if (scrollToErrorOnSubmit) {
            scrollToFirstError(Object.keys(newErrors));
          }
          return;
        }
      }

      setIsSubmitting(true);
      setSubmitResult(null);

      try {
        const sectionForSubmit =
          mode === 'wizard'
            ? visibleSections[activeStep]
            : visibleSections[visibleSections.length - 1] ?? visibleSections[0];
        const submitValues = { ...values };
        for (const field of allFields) {
          if (field.type === 'row-repeater') {
            submitValues[field.id] = normalizeRowRepeaterForSubmit(values[field.id]);
          }
        }
        const result = await onSubmit(submitValues, {
          ...submitContextRef.current,
          section: sectionForSubmit,
        });
        submitContextRef.current = {};

        if (result.errors) {
          setErrors(result.errors);
          if (scrollToErrorOnSubmit) {
            scrollToFirstError(Object.keys(result.errors));
          }
        }

        setSubmitResult({
          ok: result.ok,
          message: result.message || (result.ok ? 'فرم با موفقیت ثبت شد' : 'خطا در ثبت فرم'),
        });

        if (result.ok) {
          setIsDirty(false);
        }
      } catch (error) {
        setSubmitResult({ ok: false, message: 'خطا در ارتباط با سرور' });
      } finally {
        setIsSubmitting(false);
      }
    };

    const handleSaveDraft = async () => {
      if (!onSaveDraft) return;

      setIsSavingDraft(true);
      try {
        await onSaveDraft(values);
        setSubmitResult({ ok: true, message: 'پیش‌نویس با موفقیت ذخیره شد' });
      } catch {
        setSubmitResult({ ok: false, message: 'خطا در ذخیره پیش‌نویس' });
      } finally {
        setIsSavingDraft(false);
      }
    };

    const handleNext = async () => {
      const currentSection = visibleSections[activeStep];
      const sectionErrors = validateSection(currentSection);

      if (Object.keys(sectionErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...sectionErrors }));
        scrollToFirstError(Object.keys(sectionErrors));
        return;
      }

      if (onWizardBeforeNext) {
        setWizardNextLoading(true);
        setSubmitResult(null);
        try {
          const result = await onWizardBeforeNext(activeStep, values, { section: currentSection });
          if (!result.ok) {
            setSubmitResult({
              ok: false,
              message: result.message || 'امکان ادامهٔ فرآیند نیست.',
            });
            return;
          }
          if (result.patchValues && Object.keys(result.patchValues).length > 0) {
            setValues((prev) => ({ ...prev, ...result.patchValues }));
          }
        } catch {
          setSubmitResult({ ok: false, message: 'خطا در ارتباط با سرور' });
          return;
        } finally {
          setWizardNextLoading(false);
        }
      }

      setActiveStep((prev) => Math.min(prev + 1, visibleSections.length - 1));
    };

    const handlePrev = () => {
      setActiveStep((prev) => Math.max(prev - 1, 0));
    };

    const sectionsToRender = mode === 'wizard' ? [visibleSections[activeStep]] : visibleSections;

    const currentFormSpec: FormSpec =
      formSpec != null && typeof formSpec === 'object'
        ? { ...normalizedFormBody, sections: sectionsToRender }
        : { key: 'empty', name: 'فرم', sections: sectionsToRender };

    const formHeader =
      formSpec != null && typeof formSpec === 'object'
        ? { name: normalizedFormBody.name, description: normalizedFormBody.description }
        : null;

    const errorCount = Object.keys(errors).length;
    const hasErrors = errorCount > 0;
    const reviewActionsLayout = normalizedFormBody.settings?.reviewActionsLayout ?? 'default';
    const footerHints = (
      normalizedFormBody.extensions?.rowRepeater as { footer?: Record<string, string> } | undefined
    )?.footer;
    const savedRowCount = Array.isArray(values.requestedGrades) ? values.requestedGrades.length : 0;
    const hasRequestId = String(values.id ?? '').trim() !== '';
    const footerStatusLabel = String(
      values.statusLabel ??
        (values.presentation as Record<string, unknown> | undefined)?.statusLabel ??
        values.status ??
        '—',
    );
    const showFooterBar =
      !readonly &&
      mode === 'single' &&
      reviewActionsLayout === 'footer-bar' &&
      Boolean(reviewActions && reviewActions.length > 0);

    const renderReviewActionButtons = () =>
      reviewActions?.map((action) => {
        const actionVariant = action.variant ?? 'contained';
        const actionSize = action.size ?? (effectiveFlatPaper ? 'small' : 'large');
        const actionColor =
          action.color && action.color !== 'inherit'
            ? action.color
            : actionVariant === 'contained'
              ? 'primary'
              : 'inherit';
        const actionIcon =
          action.decision === 'SAVE' ? (
            isSubmitting ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />
          ) : isSubmitting ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            <SendIcon />
          );
        return (
          <Button
            key={action.decision}
            type="button"
            variant={actionVariant}
            size={actionSize}
            color={actionColor}
            disabled={isSubmitting || disabled || action.disabled}
            {...iconSlotForDirMismatch(swapIconSlots, 'beforeLabel', actionIcon)}
            onClick={() => {
              submitContextRef.current = { decision: action.decision };
              formRef.current?.requestSubmit();
            }}
          >
            {isSubmitting ? 'در حال ارسال...' : action.label}
          </Button>
        );
      });

    const formContent = (
      <Box
        component="form"
        ref={formRef}
        onSubmit={handleSubmit}
        sx={{ p: effectiveFlatPaper ? 0 : 3 }}
        noValidate
        dir={formDir}
      >
        {showProgress && (
          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                پیشرفت تکمیل فرم
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {Math.round(progress)}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Box>
        )}

        {mode === 'wizard' && visibleSections.length > 1 && (
          <Stepper activeStep={activeStep} sx={{ mb: 4 }} alternativeLabel>
            {visibleSections.map((section, index) => (
              <Step key={section.id}>
                <StepLabel
                  error={index < activeStep && Object.keys(validateSection(section)).length > 0}
                >
                  {section.title}
                </StepLabel>
              </Step>
            ))}
          </Stepper>
        )}

        {showValidationSummary && hasErrors && touched.size > 0 && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            <Typography variant="subtitle2" fontWeight={600}>
              {errorCount} خطا در فرم وجود دارد
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2, mt: 1 }}>
              {Object.entries(errors).slice(0, 5).map(([fieldId, error]) => {
                const field = allFields.find((f) => f.id === fieldId);
                return (
                  <Typography component="li" key={fieldId} variant="body2">
                    {field?.label || fieldId}: {error}
                  </Typography>
                );
              })}
              {errorCount > 5 && (
                <Typography component="li" variant="body2" color="text.secondary">
                  و {errorCount - 5} خطای دیگر...
                </Typography>
              )}
            </Box>
          </Alert>
        )}

        <DynamicFormRenderer
          spec={currentFormSpec}
          values={values}
          onChange={handleChange}
          onBatchChange={handleBatchChange}
          onValidate={handleValidate}
          onFieldBlur={handleFieldBlur}
          readonly={readonly}
          disabled={disabled || isSubmitting || wizardNextLoading}
          loading={loading}
          errors={errors}
          showDescriptions
          validateOnChange={validateOnChange}
          validateOnBlur={validateOnBlur}
          showValidationStatus
          defaultValueContext={defaultValueContext}
          dataSourceBaseUrl={dataSourceBaseUrl}
          dataSourceGetAuthHeaders={dataSourceGetAuthHeaders}
        />

        {submitResult && (
          <Alert
            severity={submitResult.ok ? 'success' : 'error'}
            sx={{ mb: 3, mt: 3, borderRadius: 2 }}
            onClose={() => setSubmitResult(null)}
          >
            {submitResult.message}
          </Alert>
        )}

        {showFooterBar ? (
          <Box sx={{ position: 'sticky', bottom: 12, zIndex: 10, mt: 2 }}>
            <Paper
              elevation={0}
              sx={{
                p: 1.5,
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                bgcolor: 'rgba(255,255,255,0.95)',
                backdropFilter: 'blur(8px)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2,
                  flexWrap: 'wrap',
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  {hasRequestId ? (
                    <>
                      <Typography variant="body2" color="text.primary">
                        {footerHints?.currentStatusPrefix || 'وضعیت فعلی:'}{' '}
                        <Box component="span" sx={{ fontWeight: 600 }}>
                          {footerStatusLabel}
                        </Box>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {footerHints?.editHint ||
                          'می‌توانید ردیف‌های مجاز را ویرایش کرده و سپس درخواست را برای بررسی ارسال کنید.'}
                      </Typography>
                    </>
                  ) : (
                    <>
                      <Typography variant="body2" color="text.primary">
                        {footerHints?.newDraftHint1 || 'در حال ایجاد درخواست جدید ظرفیت هستید.'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {footerHints?.newDraftHint2 ||
                          'برای فعال شدن گزینه ارسال، ابتدا پیش‌نویس را ذخیره کنید.'}
                      </Typography>
                    </>
                  )}
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {footerHints?.savedRowsPrefix || 'ردیف‌های ثبت‌شده:'}{' '}
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {savedRowCount}
                    </Box>
                  </Typography>
                  {savedRowCount === 0 ? (
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        mt: 1,
                        color: 'warning.dark',
                        bgcolor: 'warning.50',
                        border: 1,
                        borderColor: 'warning.200',
                        borderRadius: 1,
                        px: 1,
                        py: 0.75,
                      }}
                    >
                      {footerHints?.submitBlockedDraft ||
                        'برای ارسال نهایی، حداقل یک ردیف ظرفیت ثبت کنید و پیش‌نویس را ذخیره نمایید.'}
                    </Typography>
                  ) : null}
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {renderReviewActionButtons()}
                </Box>
              </Box>
            </Paper>
          </Box>
        ) : null}

        {!readonly && !showFooterBar && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: mode === 'single' && reviewActions && reviewActions.length > 0 ? 'flex-end' : 'center',
              gap: 1.5,
              mt: effectiveFlatPaper ? 2 : 4,
              flexWrap: 'wrap',
            }}
          >
            {mode === 'wizard' && (
              <>
                <Button
                  variant="outlined"
                  onClick={handlePrev}
                  disabled={activeStep === 0 || isSubmitting || wizardNextLoading}
                  {...iconSlotForDirMismatch(swapIconSlots, 'beforeLabel', <PrevIcon sx={{ transform: formDir == 'rtl' ? 'rotate(180deg)' : 'none' }} />)}
                >
                  {prevLabel}
                </Button>

                {activeStep < visibleSections.length - 1 ? (
                  <Button
                    variant="contained"
                    onClick={() => void handleNext()}
                    disabled={isSubmitting || wizardNextLoading}
                    {...iconSlotForDirMismatch(
                      swapIconSlots,
                      'afterLabel',
                      wizardNextLoading ? (
                        <CircularProgress size={18} color="inherit" />
                      ) : (
                        <NextIcon sx={formDir == 'rtl' ? {
                          transform: 'rotate(180deg)',
                          marginRight: '8px',
                          marginLeft: '-4px',
                        } : {}} />
                      ),
                    )}
                  >
                    {wizardNextLoading ? 'در حال استعلام...' : nextLabel}
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={isSubmitting || disabled}
                    {...iconSlotForDirMismatch(
                      swapIconSlots,
                      'beforeLabel',
                      isSubmitting ? <CircularProgress size={20} color="inherit" /> : <SendIcon />,
                    )}
                  >
                    {isSubmitting ? 'در حال ارسال...' : submitLabel}
                  </Button>
                )}
              </>
            )}

            {mode === 'single' && reviewActions && reviewActions.length > 0 ? (
              renderReviewActionButtons()
            ) : mode === 'single' ? (
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={isSubmitting || disabled}
                {...iconSlotForDirMismatch(
                  swapIconSlots,
                  'beforeLabel',
                  isSubmitting ? <CircularProgress size={20} color="inherit" /> : <SendIcon />,
                )}
              >
                {isSubmitting ? 'در حال ارسال...' : submitLabel}
              </Button>
            ) : null}

            {onSaveDraft && (
              <Button
                variant="outlined"
                onClick={handleSaveDraft}
                disabled={isSavingDraft || isSubmitting || disabled}
                {...iconSlotForDirMismatch(
                  swapIconSlots,
                  'beforeLabel',
                  isSavingDraft ? <CircularProgress size={20} /> : <SaveIcon />,
                )}
              >
                {isSavingDraft ? 'در حال ذخیره...' : saveDraftLabel}
              </Button>
            )}

            {onCancel && (
              <Button
                variant="outlined"
                color="inherit"
                onClick={onCancel}
                {...iconSlotForDirMismatch(swapIconSlots, 'beforeLabel', <CloseIcon />)}
                disabled={isSubmitting}
              >
                {cancelLabel}
              </Button>
            )}
          </Box>
        )}
      </Box>
    );

    if (!effectiveShowHeader) {
      return formContent;
    }

    return (
      <Box sx={{ maxWidth: 900, mx: 'auto' }} dir={formDir}>
        <Paper
          elevation={effectiveFlatPaper ? 0 : undefined}
          sx={{
            overflow: 'hidden',
            position: 'relative',
            ...(effectiveFlatPaper && {
              bgcolor: 'transparent',
              backgroundImage: 'none',
              boxShadow: 'none',
              '--Paper-shadow': 'none',
              '--Paper-overlay': 'none',
            }),
          }}
        >
          <Box sx={{ px: 3, py: 2.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="h5" fontWeight={700}>
              {formHeader?.name?.trim() ? formHeader.name : 'فرم'}
            </Typography>
            {formHeader?.description?.trim() ? (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {formHeader.description}
              </Typography>
            ) : null}
          </Box>

          <Box sx={{ height: 4, bgcolor: 'primary.main' }} />

          {loading && (
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                bgcolor: 'rgba(255,255,255,0.8)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1,
              }}
            >
              <CircularProgress />
            </Box>
          )}

          {formContent}
        </Paper>
      </Box>
    );
  };
}
