import { forwardRef, type ElementRef } from 'react';
import type { TextFieldProps, Theme } from '../../../types';
import { useComponentAccessAllowed } from '../../../helpers';

export const TextFieldFactory = ({ BaseTextField, useTheme }: any) => {
  return forwardRef<ElementRef<typeof BaseTextField>, TextFieldProps>(function TextField(
    {
      label,
      error,
      helperText,
      fullWidth,
      id,
      inputClassName,
      inputProps,
      sx,
      componentAccess,
      componentAccessDenied = 'hide',
      disabled,
      ...rest
    },
    ref,
  ) {
    const theme = (useTheme as () => Theme)();
    const defaultDir = theme.direction ?? 'rtl';
    const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

    if (hasGate && componentAccessDenied === 'hide' && !allowed) {
      return null;
    }

    const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

    return (
      <BaseTextField
        ref={ref}
        id={id}
        label={label}
        error={!!error}
        helperText={error || helperText}
        fullWidth={fullWidth}
        variant="outlined"
        size="small"
        inputProps={{ dir: defaultDir, ...inputProps }}
        sx={sx}
        className={inputClassName}
        disabled={disabled || deniedDisabled}
        {...rest}
      />
    );
  });
};
