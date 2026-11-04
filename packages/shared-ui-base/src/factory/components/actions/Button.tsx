import { forwardRef, type ElementRef } from 'react';
import type { ButtonProps } from '../../../types';
import { useComponentAccessAllowed } from '../../../helpers';



export const ButtonFactory = ({ BaseButton, materialIconLigatureFromSpecKey }: any) => {


  const variantMap = {
    primary: { variant: 'contained' as const, color: 'primary' as const },
    secondary: { variant: 'outlined' as const, color: 'primary' as const },
    danger: { variant: 'contained' as const, color: 'error' as const },
  };

  return forwardRef<ElementRef<typeof BaseButton>, ButtonProps>(function Button(
    {
      variant = 'primary',
      icon,
      children,
      componentAccess,
      componentAccessDenied = 'hide',
      disabled,
      ...rest
    },
    ref,
  ) {
    const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

    if (hasGate && componentAccessDenied === 'hide' && !allowed) {
      return null;
    }

    const variantKey = variant != null && variant in variantMap ? variant : 'primary';
    const { variant: muiVariant, color } = variantMap[variantKey];
    const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

    return (
      <BaseButton
        ref={ref}
        variant={muiVariant}
        color={color}
        disableElevation
        sx={{ textTransform: 'none', fontWeight: 600 }}
        startIcon={
          icon ? (
            <span
              className="material-icons"
              aria-hidden
              style={{ fontSize: 18, fontFamily: '"Material Icons"', lineHeight: 1 }}
            >
              {materialIconLigatureFromSpecKey(icon)}
            </span>
          ) : undefined
        }
        disabled={disabled || deniedDisabled}
        {...rest}
      >
        {children}
      </BaseButton>
    );
  });

};

