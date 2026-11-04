import { forwardRef, type ElementRef } from 'react';
import MuiIconButton from '@mui/material/IconButton';
import type { IconButtonProps as MuiIconButtonProps } from '@mui/material/IconButton';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

export interface IconButtonProps extends MuiIconButtonProps {
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
}

export const IconButton = forwardRef<ElementRef<typeof MuiIconButton>, IconButtonProps>(
  function IconButton(
    { componentAccess, componentAccessDenied = 'hide', disabled, ...rest },
    ref,
  ) {
    const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

    if (hasGate && componentAccessDenied === 'hide' && !allowed) {
      return null;
    }

    const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

    return <MuiIconButton ref={ref} disabled={disabled || deniedDisabled} {...rest} />;
  },
);
