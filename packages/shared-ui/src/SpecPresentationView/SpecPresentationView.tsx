import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Stepper } from '../Stepper';
import { PresentationSpecDirProvider } from './context/PresentationSpecDirContext';
import { PresentationLinkBaseProvider } from './context/PresentationLinkBaseContext';
import { PresentationTemplatesProvider } from './context/PresentationTemplatesContext';
import { PresentationButtonFormSubmitProvider } from './context/PresentationButtonFormSubmitContext';
import { PresentationValuesProvider } from './context/PresentationValuesContext';
import { PresentationNodeView } from './internal/PresentationNodeView';
import type { PresentationButtonFormSubmitHandler, PresentationSpec } from './presentationTypes';

export interface SpecPresentationViewProps {
  spec: PresentationSpec;
  values?: Record<string, unknown>;
  /** اختیاری: کلاس روت برای تم یا فاصلهٔ بیرونی */
  className?: string;
  /** معمولاً `base_url` فرانت‌اند در اسپک — برای تکمیل خودکار مسیرهای نسبی در لینک‌ها */
  linkBasePath?: string;
  /**
   * وقتی نود `button-form` دارای `submitService` است: ارسال با fetch (invoke-spec) به‌جای submit کلاسیک.
   * باید توسط رانتایم (مثلاً `submitLiveForm`) پیاده شود.
   */
  onButtonFormSubmit?: PresentationButtonFormSubmitHandler;
}

export function SpecPresentationView({
  spec,
  values = {},
  className,
  linkBasePath = '',
  onButtonFormSubmit,
}: SpecPresentationViewProps) {
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const dir = spec.settings?.dir ?? 'rtl';
  const showStepper = spec.settings?.slidesShowStepper ?? false;
  const slides = spec.slides ?? [];

  const safeIndex = slides.length > 0 ? Math.min(activeSlideIndex, slides.length - 1) : 0;
  const stepItems = slides.map((s) => ({ id: s.id, label: s.id }));

  return (
    <PresentationSpecDirProvider dir={dir}>
      <PresentationLinkBaseProvider linkBasePath={linkBasePath}>
        <PresentationTemplatesProvider templates={spec.templates}>
          <PresentationValuesProvider values={values}>
            <PresentationButtonFormSubmitProvider handler={onButtonFormSubmit}>
            <Box
              className={className}
              dir={dir}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}
            >
              {slides.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  اسلایدی در اسپک تعریف نشده است.
                </Typography>
              ) : (
                <>
                  {showStepper && slides.length > 1 ? (
                    <Stepper
                      steps={stepItems}
                      activeStepIndex={safeIndex}
                      onStepClick={setActiveSlideIndex}
                      orientation="horizontal"
                    />
                  ) : null}

                  {showStepper ? (
                    <PresentationNodeView node={slides[safeIndex]!} />
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {slides.map((slide) => (
                        <PresentationNodeView key={slide.id} node={slide} />
                      ))}
                    </Box>
                  )}
                </>
              )}
            </Box>
            </PresentationButtonFormSubmitProvider>
          </PresentationValuesProvider>
        </PresentationTemplatesProvider>
      </PresentationLinkBaseProvider>
    </PresentationSpecDirProvider>
  );
}
