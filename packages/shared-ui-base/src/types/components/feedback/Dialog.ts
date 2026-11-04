import type { ComponentPropsWithoutRef } from 'react';
import type MuiDialog from '@mui/material/Dialog';
import type { ComponentAccessSpec } from '../../aligned/componentAccessSpec';

type MuiDialogBaseProps = ComponentPropsWithoutRef<typeof MuiDialog>;

/**
 * هم‌تراز دقیق با `export type DialogProps` در `shared-ui-mui6/src/components/feedback/Dialog.tsx`.
 */
export type SharedUiDialogProps = MuiDialogBaseProps & {
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
};

/** نام ترجیحی در public API. */
export type DialogProps = SharedUiDialogProps;
