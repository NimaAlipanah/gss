import { forwardRef } from 'react';
import type { AlertProps, BaseAlertProps } from '../../../types';


export function AlertFactory({ BaseAlert }: { BaseAlert: React.ComponentType<BaseAlertProps> }) {
  return forwardRef<HTMLDivElement, AlertProps>(function Alert(
    { severity = 'info', title, children, onClose, className = '', sx },
    ref,
  ) {
    return (
      <BaseAlert
        ref={ref}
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
      </BaseAlert>
    );
  });

}
