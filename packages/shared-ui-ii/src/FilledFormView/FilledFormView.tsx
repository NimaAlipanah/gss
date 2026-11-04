/**
 * FilledFormView – نمایش فقط‌خواندنی دادهٔ پر شدهٔ فرم با آکاردئون
 * برای استفاده یکسان در: فرم‌های من (مدیر)، جزئیات فرایند (کارشناس/رئیس)، و لیست فرایندها (workflow/instances)
 */

import { Box, Accordion, AccordionSummary, AccordionDetails, Typography, CircularProgress } from '@mui/material'
import { ExpandMore as ExpandMoreIcon } from '@mui/icons-material'
import { DynamicFormRenderer } from '../DynamicFormRenderer'
import type { FormSpec } from '../DynamicFormRenderer'

export interface FilledFormViewProps {
  /** مشخصات فرم (همان spec که به DynamicFormRenderer می‌دهید) */
  spec: FormSpec | null
  /** دادهٔ پر شده (formData / runtime_context.formData) */
  values: Record<string, unknown>
  /** عنوان آکاردئون (مثلاً نام مدرسه) */
  title: string
  /** آیا آکاردئون به‌طور پیش‌فرض باز باشد */
  defaultExpanded?: boolean
  /** در حال بارگذاری spec */
  loading?: boolean
}

export function FilledFormView({
  spec,
  values,
  title,
  defaultExpanded = true,
  loading = false,
}: FilledFormViewProps) {
  return (
    <Accordion defaultExpanded={defaultExpanded} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, '&:before': { display: 'none' } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 48, '& .MuiAccordionSummary-content': { my: 1 } }}>
        <Typography variant="subtitle1" fontWeight={600}>
          {title}
        </Typography>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0, pb: 2 }}>
        <Box
          dir="rtl"
          sx={{
            p: 2,
            pt: 1,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)'),
            textAlign: 'right !important',
            '& .MuiInputBase-input': { textAlign: 'right !important' },
            '& .MuiInputBase-inputMultiline': { textAlign: 'right !important' },
          }}
        >
          {loading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 2, justifyContent: 'center' }}>
              <CircularProgress size={20} />
              <Typography variant="body2" color="text.secondary">
                در حال بارگذاری مشخصات فرم...
              </Typography>
            </Box>
          ) : !spec || !spec.sections?.length ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
              مشخصات فرم در دسترس نیست.
            </Typography>
          ) : (
            <DynamicFormRenderer spec={spec} values={values} readonly showDescriptions={false} />
          )}
        </Box>
      </AccordionDetails>
    </Accordion>
  )
}
