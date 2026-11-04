import type { ComponentProps, ReactElement } from 'react';
import type MuiChip from '@mui/material/Chip';

type MuiChipProps = ComponentProps<typeof MuiChip>;

/**
 * کپی one-to-one از `ChipProps` در `shared-ui-mui6/src/components/display/Chip.tsx`.
 */
export type SharedUiChipProps = Omit<MuiChipProps, 'icon' | 'size'> & {
  /** Material Icons ligature name, or a React element like MUI Chip `icon`. */
  icon?: string | ReactElement;
  /** MUI `small` / `medium`, or legacy `sm` / `md`. */
  size?: MuiChipProps['size'] | 'sm' | 'md';
};

/** نام ترجیحی در public API. */
export type ChipProps = SharedUiChipProps;
