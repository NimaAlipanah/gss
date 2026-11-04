import type { ReactNode, ComponentProps } from 'react';
import type MuiAlert from '@mui/material/Alert';

export type AlertProps = {
    severity?: 'info' | 'success' | 'warning' | 'error';
    title?: string;
    children: ReactNode;
    onClose?: () => void;
    className?: string;
  } & Pick<ComponentProps<typeof MuiAlert>, 'sx'>;
  