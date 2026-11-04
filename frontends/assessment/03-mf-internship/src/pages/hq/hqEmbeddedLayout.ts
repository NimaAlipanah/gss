import type { SxProps, Theme } from '@mui/material/styles';

/** استایل مشترک صفحات HQ وقتی داخل Layout اصلی internship (سایدبار + هدر) رندر می‌شوند. */
export const HQ_EMBEDDED_PAGE_SX: SxProps<Theme> = {
  width: '100%',
  minWidth: 0,
};

export const HQ_EMBEDDED_STACK_SX: SxProps<Theme> = {
  width: '100%',
  gap: 2,
};

export const HQ_EMBEDDED_HERO_SX: SxProps<Theme> = {
  p: { xs: 1.5, md: 2 },
  borderRadius: 2,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};
