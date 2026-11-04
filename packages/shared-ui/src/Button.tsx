import { forwardRef, type ElementRef } from 'react';
import MuiButton from '@mui/material/Button';
import type { ButtonProps as MuiButtonProps } from '@mui/material/Button';
import { materialIconLigatureFromSpecKey } from './Icon';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

/** `MuiButtonProps<any>` تا با `component={RouterLink}` و `to` سازگار باشد. */
export interface ButtonProps extends Omit<MuiButtonProps<any>, 'variant' | 'color'> {
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: string;
  children: React.ReactNode;
  /**
   * اگر داخل `AuthGuard` باشد، با `hasComponentAccess` هم‌خوان با IAM اعمال می‌شود.
   * بدون کانتکست یا بدون این prop، دکمه مثل حالت عادی رندر می‌شود.
   */
  componentAccess?: ComponentAccessSpec;
  /** وقتی `componentAccess` ست است و کاربر مجاز نیست (پیش‌فرض: مخفی مثل `RequireComponentAccess`). */
  componentAccessDenied?: 'hide' | 'disable';
}

const variantMap = {
  primary: { variant: 'contained' as const, color: 'primary' as const },
  secondary: { variant: 'outlined' as const, color: 'primary' as const },
  danger: { variant: 'contained' as const, color: 'error' as const },
};

export const Button = forwardRef<ElementRef<typeof MuiButton>, ButtonProps>(function Button(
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

  const variantKey: keyof typeof variantMap =
    variant === 'primary' || variant === 'secondary' || variant === 'danger' ? variant : 'primary';
  const { variant: muiVariant, color } = variantMap[variantKey];
  const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

  return (
    <MuiButton
      ref={ref}
      variant={muiVariant}
      color={color}
      disableElevation
      sx={{ textTransform: 'none', fontWeight: 600 }}
      startIcon={
        icon ? (
          <span className="material-icons" style={{ fontSize: 18 }}>
            {materialIconLigatureFromSpecKey(icon)}
          </span>
        ) : undefined
      }
      disabled={disabled || deniedDisabled}
      {...rest}
    >
      {children}
    </MuiButton>
  );
});
