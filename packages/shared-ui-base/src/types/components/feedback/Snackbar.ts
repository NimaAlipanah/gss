import type { ReactNode } from 'react';
import type { SnackbarOrigin } from '@mui/material/Snackbar';
import type { SxProps, Theme } from '@mui/material/styles';

export type SnackbarAnchorProp =
  | 'bottom-center'
  | 'bottom-start'
  | 'bottom-end'
  | 'top-center'
  | 'top-start'
  | 'top-end'
  | SnackbarOrigin;

export interface SnackbarProps {
  open: boolean;
  message?: string | null;
  onClose: () => void;
  autoHideDuration?: number;
  anchorOrigin?: SnackbarAnchorProp;
  action?: ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
  children?: ReactNode;
}
