import type { ComponentProps } from 'react';
import MuiAlert from '@mui/material/Alert';

export type AlertProps = {
  severity?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
} & Pick<ComponentProps<typeof MuiAlert>, 'sx'>;

export function Alert({
  severity = 'info',
  title,
  children,
  onClose,
  className = '',
  sx,
}: AlertProps) {
  return (
    <MuiAlert
      severity={severity}
      title={title}
      onClose={onClose}
      className={className}
      role="alert"
      sx={[{ borderRadius: 2 }, ...(Array.isArray(sx) ? sx : sx != null ? [sx] : [])]}
    >
      {title && <strong>{title}</strong>}
      {title && ' '}
      {children}
    </MuiAlert>
  );
}
