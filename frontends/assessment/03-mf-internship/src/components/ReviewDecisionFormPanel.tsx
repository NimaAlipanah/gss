import type { ReactNode } from 'react';
import { Box, Typography, alpha, useTheme, type Theme } from '@mui/material';
import type { SxProps } from '@mui/material/styles';
import type { ReviewStageKey } from '../api/flowRuntime';
import type { ReviewDecisionAction } from '../utils/internshipReviewFormPresentation';
import { REVIEW_STAGE_LABEL } from '../utils/internshipReviewStage';

const ACTION_PALETTE: Record<ReviewDecisionAction, 'success' | 'error' | 'warning'> = {
  approve: 'success',
  reject: 'error',
  return: 'warning',
};

/** استایل ظاهری فرم بررسی — محتوا از spec فلو؛ فقط UI */
export function reviewDecisionFormPanelSx(
  theme: Theme,
  opts: { action: ReviewDecisionAction; stage?: ReviewStageKey | null },
): SxProps<Theme> {
  const accent = theme.palette[ACTION_PALETTE[opts.action]].main;

  return {
    bgcolor: 'background.paper',
    borderRadius: 2.5,
    border: '1px solid',
    borderColor: alpha(accent, 0.22),
    overflow: 'hidden',
    boxShadow: `0 8px 28px ${alpha(theme.palette.common.black, 0.04)}`,

    /* نوار مرحله جایگزین عنوان تکراری سکشن spec می‌شود */
    ...(opts.stage
      ? { '& .MuiTypography-subtitle1': { display: 'none' } }
      : {
          '& .MuiTypography-subtitle1': {
            fontSize: '0.9375rem',
            fontWeight: 800,
            color: 'text.primary',
            pb: 1.25,
            mb: 2,
            borderBottom: '1px solid',
            borderColor: alpha(theme.palette.divider, 0.9),
          },
        }),

    '& .MuiFormControl-root:has(.MuiCheckbox-root)': {
      width: '100%',
      mb: 1.25,
    },
    '& .MuiFormControlLabel-root:has(.MuiCheckbox-root)': {
      width: '100%',
      m: 0,
      px: 2,
      py: 1.5,
      gap: 1,
      borderRadius: 2.5,
      border: '1px solid',
      borderColor: alpha(theme.palette.divider, 0.95),
      bgcolor: alpha(theme.palette.grey[50], 0.9),
      alignItems: 'flex-start',
      transition: 'border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease',
      '&:hover': {
        borderColor: alpha(accent, 0.45),
        bgcolor: alpha(accent, 0.04),
      },
    },
    '& .MuiFormControlLabel-root:has(.MuiCheckbox-root.Mui-checked)': {
      borderColor: alpha(accent, 0.55),
      bgcolor: alpha(accent, 0.07),
      boxShadow: `inset 3px 0 0 ${accent}`,
    },
    '& .MuiFormControlLabel-label': {
      fontSize: '0.875rem',
      fontWeight: 600,
      lineHeight: 1.55,
      color: 'text.primary',
      pt: 0.25,
    },
    '& .MuiCheckbox-root': {
      p: 0.5,
      color: alpha(theme.palette.text.secondary, 0.55),
      '&.Mui-checked': {
        color: ACTION_PALETTE[opts.action],
      },
    },

    '& .MuiFormControl-root:has(textarea)': {
      width: '100%',
      mt: 0.5,
    },
    '& .MuiInputLabel-root': {
      fontWeight: 600,
      fontSize: '0.8125rem',
      color: 'text.secondary',
      position: 'static',
      transform: 'none',
      mb: 0.75,
    },
    '& .MuiInputLabel-shrink': {
      transform: 'none',
    },
    '& .MuiOutlinedInput-root': {
      borderRadius: 2.5,
      bgcolor: alpha(theme.palette.grey[50], 0.85),
      transition: 'background-color 0.18s ease, box-shadow 0.18s ease',
      '& fieldset': {
        borderColor: alpha(theme.palette.divider, 0.95),
      },
      '&:hover fieldset': {
        borderColor: alpha(accent, 0.4),
      },
      '&.Mui-focused': {
        bgcolor: 'background.paper',
        boxShadow: `0 0 0 3px ${alpha(accent, 0.12)}`,
        '& fieldset': {
          borderColor: accent,
          borderWidth: 1,
        },
      },
    },
    '& .MuiInputBase-inputMultiline': {
      minHeight: 88,
      lineHeight: 1.65,
      fontSize: '0.875rem',
    },

    '& form > .MuiBox-root:last-of-type': {
      display: 'flex',
      flexDirection: 'row-reverse',
      justifyContent: 'flex-start',
      flexWrap: 'wrap',
      gap: 1.25,
      mt: 3,
      pt: 2.25,
      borderTop: '1px solid',
      borderColor: alpha(theme.palette.divider, 0.9),
    },
    '& .MuiButton-root': {
      borderRadius: 2.5,
      px: 2.75,
      py: 1.05,
      minHeight: 44,
      fontWeight: 800,
      fontSize: '0.875rem',
      textTransform: 'none',
      boxShadow: 'none',
    },
    '& .MuiButton-contained': {
      boxShadow: `0 4px 14px ${alpha(accent, 0.28)}`,
      '&:hover': {
        boxShadow: `0 6px 18px ${alpha(accent, 0.34)}`,
      },
    },
    '& .MuiButton-outlined': {
      borderWidth: 1.5,
      borderColor: alpha(theme.palette.text.primary, 0.18),
      color: 'text.primary',
      bgcolor: 'background.paper',
      '&:hover': {
        borderColor: alpha(theme.palette.text.primary, 0.32),
        bgcolor: alpha(theme.palette.grey[100], 0.8),
      },
    },
  };
}

type ReviewDecisionFormPanelProps = {
  action: ReviewDecisionAction;
  stage?: ReviewStageKey | null;
  stageLabel?: string;
  children: ReactNode;
};

/** قاب ظاهری دور DynamicForm — spec فلو بدون تغییر */
export function ReviewDecisionFormPanel({ action, stage, stageLabel, children }: ReviewDecisionFormPanelProps) {
  const theme = useTheme();
  const accentKey = ACTION_PALETTE[action];
  const label = stageLabel || (stage ? REVIEW_STAGE_LABEL[stage] : '');

  return (
    <Box sx={reviewDecisionFormPanelSx(theme, { action, stage })}>
      {stage && label ? (
        <Box
          sx={{
            px: 2,
            py: 1.25,
            bgcolor: alpha(theme.palette[accentKey].main, 0.06),
            borderBottom: '1px solid',
            borderColor: alpha(theme.palette[accentKey].main, 0.12),
          }}
        >
          <Typography variant="caption" fontWeight={700} color={`${accentKey}.dark`}>
            {label}
          </Typography>
        </Box>
      ) : null}
      <Box sx={{ px: { xs: 1.75, sm: 2.25 }, py: 2 }}>{children}</Box>
    </Box>
  );
}
