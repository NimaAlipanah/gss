import type { ComponentPropsWithoutRef, ElementType } from 'react';
import MuiTablePagination from '@mui/material/TablePagination';
import type { Theme } from '@mui/material/styles';
import { Box } from '@mui/material';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

type MuiRest = Omit<ComponentPropsWithoutRef<typeof MuiTablePagination>, 'component'>;

export type TablePaginationProps = MuiRest & {
  /** پیش‌فرض `div` برای استفاده خارج از `<table>`. */
  component?: ElementType;
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
};

/** در RTL پیش‌فرض MUI روی Select صفحه‌بندی `padding-left` می‌گذارد؛ برای نمایش درست مقدار باید فضا سمت راست (پایان خط در RTL) باشد. */
// MuiNativeSelect-root-MuiSelect-select-MuiInputBase-input
function tablePaginationSelectRtlSx(theme: Theme) {
  if (theme.direction !== 'rtl') return {};
  return {
    '& .MuiTablePagination-select': {
      '& .MuiInputBase-input': {
        paddingLeft: '24px',
        paddingRight: 0,
      },
    },
  };
}

export function TablePagination({
  componentAccess,
  componentAccessDenied = 'hide',
  component: RootComponent = 'div',
  ...rest
}: TablePaginationProps) {
  const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

  if (hasGate && componentAccessDenied === 'hide' && !allowed) {
    return null;
  }

  const { sx, ...restWithoutSx } = rest;
  const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;
  const el = (
    <MuiTablePagination
      component={RootComponent}
      {...restWithoutSx}
      sx={[tablePaginationSelectRtlSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    />
  );

  if (deniedDisabled) {
    return (
      <Box sx={{ opacity: 0.5, pointerEvents: 'none', userSelect: 'none' }} aria-disabled>
        {el}
      </Box>
    );
  }

  return el;
}
