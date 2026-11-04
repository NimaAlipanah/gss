import React, { useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Box, Paper, Typography, Button, CircularProgress, Alert, Stepper, Step, StepLabel, LinearProgress } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Send as SendIcon, Close as CloseIcon, NavigateNext as NextIcon, NavigateBefore as PrevIcon, Save as SaveIcon } from '@mui/icons-material';
import {
  DynamicFormRenderer,
  FormSpec as InternalFormSpec,
  FormSection,
  type RoleNotationRendererProps,
} from './DynamicFormRenderer';
import { validateField, isEmpty, evaluateConditionGroup } from './validation';
import { applyDependencies, resetRunOnceTracker } from './dependencies';
import type { ValidationRule } from './validation';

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

/** دکمه‌های تصمیم برای نودهای بررسی (مثلاً تأیید سنجش / رد / برگشت) */
export interface ReviewAction {
  decision: string;
  label: string;
  color?: 'primary' | 'success' | 'error' | 'warning';
}

export interface SubmitContext {
  decision?: string;
  /** سکشن فعال هنگام ثبت؛ `submitService` برای invoke نهایی از اسپک همان سکشن خوانده می‌شود. */
  section?: FormSection;
}

export interface DynamicFormWithSubmitProps {
  formSpec: InternalFormSpec;
  initialValues?: Record<string, unknown>;
  /** در صورت استفاده از reviewActions، context.decision مقدار دکمهٔ انتخاب‌شده را دارد */
  onSubmit: (values: Record<string, unknown>, context?: SubmitContext) => Promise<{ ok: boolean; message?: string; errors?: Record<string, string> }>;
  onCancel?: () => void;
  onSaveDraft?: (values: Record<string, unknown>) => Promise<void>;
  onChange?: (values: Record<string, unknown>, isValid: boolean) => void;
  submitLabel?: string;
  cancelLabel?: string;
  saveDraftLabel?: string;
  nextLabel?: string;
  prevLabel?: string;
  readonly?: boolean;
  disabled?: boolean;
  loading?: boolean;
  showHeader?: boolean;
  showProgress?: boolean;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
  validateOnSubmit?: boolean;
  mode?: 'single' | 'wizard';
  autoSaveDraft?: boolean;
  autoSaveInterval?: number;
  showValidationSummary?: boolean;
  scrollToErrorOnSubmit?: boolean;
  confirmBeforeLeave?: boolean;
  /** دکمه‌های تصمیم برای نود بررسی (تأیید / رد / برگشت)؛ در صورت تنظیم، به‌جای یک دکمهٔ «ثبت» این دکمه‌ها نمایش داده می‌شوند */
  reviewActions?: ReviewAction[];
  /** Context for fields with defaultValueSource.type === 'context' (e.g. { currentSchool: { localId, name } }). */
  defaultValueContext?: Record<string, unknown>;
  /** Base URL for dataSource / defaultValueSource API requests. */
  dataSourceBaseUrl?: string;
  /** Auth headers for dataSource / defaultValueSource API. */
  dataSourceGetAuthHeaders?: () => Record<string, string>;
  /** بدون سایه و پس‌زمینه شفاف (مثلاً داخل Dialog) */
  flatPaper?: boolean;
  /** آیکون ✓/✗ کنار برچسب فیلد (پیش‌فرض: true) */
  showValidationStatus?: boolean;
  /** padding داخلی `<form>` — برای embed در Dialog معمولاً 0 */
  formPadding?: number | string;
  /** آیکون‌های دکمه‌های اقدام (ارسال/بستن) */
  showActionIcons?: boolean;
  /**
   * در حالت wizard: قبل از رفتن به مرحلهٔ بعد (روی «مرحله بعد»).
   * `context.section` همان سکشن فعلی است؛ سرویس از `section.submitService` در اسپک تعیین می‌شود.
   */
  onWizardBeforeNext?: (
    fromStepIndex: number,
    values: Record<string, unknown>,
    context: { section: FormSection },
  ) => Promise<{ ok: boolean; message?: string; patchValues?: Record<string, unknown> }>;
  /** رندر فیلدهای type: roleNotation */
  renderRoleNotation?: (props: RoleNotationRendererProps) => ReactNode;
}

export function DynamicFormWithSubmit({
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
  showValidationStatus = true,
  formPadding = 3,
  showActionIcons = true,
  onWizardBeforeNext,
  renderRoleNotation,
}: DynamicFormWithSubmitProps) {
  const theme = useTheme();
  const specMaybe =
    formSpec != null && typeof formSpec === 'object'
      ? (formSpec as unknown as {
          sections?: FormSection[];
          spec?: { sections?: FormSection[]; settings?: { dir?: string } } | null;
          settings?: { dir?: string };
        })
      : null;
  const resolvedSections = Array.isArray(specMaybe?.sections)
    ? specMaybe.sections
    : Array.isArray(specMaybe?.spec?.sections)
      ? (specMaybe.spec!.sections as FormSection[])
      : [];

  const formDirRaw = specMaybe?.spec?.settings?.dir ?? specMaybe?.settings?.dir;
  const formDir: 'ltr' | 'rtl' =
    formDirRaw === 'ltr' || formDirRaw === 'rtl' ? formDirRaw : 'rtl';
  /** ناهماهنگی DOM راست‌چین با تم LTR باعث برعکس دیده شدن آیکون‌های MUI می‌شود */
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

  // Get all fields flattened
  const allFields = resolvedSections.flatMap((s) => s.fields ?? []);

  // Get visible sections (for wizard mode)
  const visibleSections = resolvedSections.filter((section) => {
    if (section.showWhen) {
      return evaluateConditionGroup(section.showWhen, values);
    }
    return true;
  });

  // Calculate progress
  const filledFieldsCount = allFields.filter((field) => !isEmpty(values[field.id])).length;
  const totalFieldsCount = allFields.length;
  const progress = totalFieldsCount > 0 ? (filledFieldsCount / totalFieldsCount) * 100 : 0;

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!confirmBeforeLeave || !isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [confirmBeforeLeave, isDirty]);

  // Auto-save draft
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

  // Reset form only when initialValues *content* changes (نه صرفاً رفرنس) تا از حلقهٔ بی‌نهایت جلوگیری شود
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

  // Handle field change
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

  // Handle batch change
  const handleBatchChange = useCallback((changes: Record<string, unknown>) => {
    setValues((prev) => ({ ...prev, ...changes }));
    setIsDirty(true);
  }, []);

  // Notify parent of changes (callback از ref؛ فقط وقتی payload واقعاً عوض شده)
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

  // Validate single field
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

  // Validate entire form
  const validateFormFields = useCallback((): Record<string, string> => {
    const newErrors: Record<string, string> = {};

    for (const field of allFields) {
      // Skip hidden fields
      if (field.hidden) continue;

      // Check visibility based on dependencies
      const state = applyDependencies(field.id, field.dependencies, {
        visible: !field.hidden,
      }, values);

      if (!state.visible) continue;

      const error = validateSingleField(field, values[field.id]);
      if (error) {
        newErrors[field.id] = error;
      }
    }

    // equipment_table row-sum validation: existing + supply_loan + supply_purchase === needed (always run for equipment_table)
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

    return newErrors;
  }, [allFields, resolvedSections, values, validateSingleField]);

  // Validate section (for wizard mode)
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

  // Handle validate callback from renderer
  const handleValidate = useCallback((newErrors: Record<string, string>) => {
    setErrors(newErrors);
  }, []);

  // Handle field blur
  const handleFieldBlur = useCallback((fieldId: string) => {
    setTouched((prev) => new Set(prev).add(fieldId));
  }, []);

  // Scroll to first error — بعد از commit شدن state اجرا شود تا المان خطا در DOM باشد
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

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (validateOnSubmit) {
      const newErrors = validateFormFields();
      setErrors(newErrors);

      if (Object.keys(newErrors).length > 0) {
        // Mark all fields as touched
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
      const result = await onSubmit(values, {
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

  // Handle save draft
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

  // Handle next step (wizard mode)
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

  // Handle previous step (wizard mode)
  const handlePrev = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  // Get sections to render based on mode
  const sectionsToRender = mode === 'wizard' ? [visibleSections[activeStep]] : visibleSections;

  // Create form spec for current view
  const currentFormSpec: InternalFormSpec =
    formSpec != null && typeof formSpec === 'object'
      ? { ...(formSpec as InternalFormSpec), sections: sectionsToRender }
      : { key: 'empty', name: 'فرم', sections: sectionsToRender };

  const formHeader =
    formSpec != null && typeof formSpec === 'object'
      ? (formSpec as { name?: string; description?: string })
      : null;

  // Error summary
  const errorCount = Object.keys(errors).length;
  const hasErrors = errorCount > 0;

  const formContent = (
    <Box
      component="form"
      ref={formRef}
      onSubmit={handleSubmit}
      sx={{ p: formPadding }}
      noValidate
      dir={formDir}
    >
      {/* Progress bar */}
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

      {/* Wizard stepper */}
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

      {/* Validation summary */}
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



      {/* Form content */}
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
        showValidationStatus={showValidationStatus}
        defaultValueContext={defaultValueContext}
        dataSourceBaseUrl={dataSourceBaseUrl}
        dataSourceGetAuthHeaders={dataSourceGetAuthHeaders}
        renderRoleNotation={renderRoleNotation}
      />

      {/* Submit result */}
      {submitResult && (
        <Alert
          severity={submitResult.ok ? 'success' : 'error'}
          sx={{ mb: 3, mt: 3, borderRadius: 2 }}
          onClose={() => setSubmitResult(null)}
        >
          {submitResult.message}
        </Alert>
      )}

      {/* Actions */}
      {!readonly && (
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 4, flexWrap: 'wrap' }}>
          {/* Wizard navigation */}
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
                        marginLeft: '-4px'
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

          {/* Single form submit or review decision buttons */}
          {mode === 'single' && reviewActions && reviewActions.length > 0 ? (
            reviewActions.map((action) => (
              <Button
                key={action.decision}
                type="button"
                variant="contained"
                size="large"
                color={action.color || 'primary'}
                disabled={isSubmitting || disabled}
                {...iconSlotForDirMismatch(
                  swapIconSlots,
                  'beforeLabel',
                  showActionIcons && !isSubmitting ? <SendIcon /> : isSubmitting ? <CircularProgress size={20} color="inherit" /> : undefined,
                )}
                onClick={() => {
                  submitContextRef.current = { decision: action.decision };
                  formRef.current?.requestSubmit();
                }}
              >
                {isSubmitting ? 'در حال ارسال...' : action.label}
              </Button>
            ))
          ) : mode === 'single' ? (
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={isSubmitting || disabled}
              {...iconSlotForDirMismatch(
                swapIconSlots,
                'beforeLabel',
                showActionIcons && !isSubmitting ? <SendIcon /> : isSubmitting ? <CircularProgress size={20} color="inherit" /> : undefined,
              )}
            >
              {isSubmitting ? 'در حال ارسال...' : submitLabel}
            </Button>
          ) : null}

          {/* Save draft button */}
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

          {/* Cancel button */}
          {onCancel && (
            <Button
              variant="outlined"
              color="inherit"
              onClick={onCancel}
              {...iconSlotForDirMismatch(
                swapIconSlots,
                'beforeLabel',
                showActionIcons ? <CloseIcon /> : undefined,
              )}
              disabled={isSubmitting}
            >
              {cancelLabel}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );


  if (!showHeader) {
    return formContent;
  }

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto' }} dir={formDir}>
      <Paper
        elevation={flatPaper ? 0 : undefined}
        sx={{
          overflow: 'hidden',
          position: 'relative',
          ...(flatPaper && {
            bgcolor: 'transparent',
            backgroundImage: 'none',
            boxShadow: 'none',
            '--Paper-shadow': 'none',
            '--Paper-overlay': 'none',
          }),
        }}
      >
        {/* Header */}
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

        {/* Loading overlay */}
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
}

export default DynamicFormWithSubmit;
