import { forwardRef, type ElementRef } from 'react';
import type { IconButtonProps } from '../../../types';
import { useComponentAccessAllowed } from '../../../helpers';


export const IconButtonFactory = ({ BaseIconButton }: any) => {
  return forwardRef<ElementRef<typeof BaseIconButton>, IconButtonProps>(
    function IconButton(
      { componentAccess, componentAccessDenied = 'hide', disabled, ...rest },
      ref,
    ) {
      const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

      if (hasGate && componentAccessDenied === 'hide' && !allowed) {
        return null;
      }

      const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

      return <BaseIconButton ref={ref} disabled={disabled || deniedDisabled} {...rest} />;
    },
  );
}


