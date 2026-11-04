import { forwardRef, type ElementRef } from 'react';
import MuiTextField from '@mui/material/TextField';
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

export interface TextFieldProps extends Omit<MuiTextFieldProps, 'variant' | 'error'> {
  label?: string;
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  inputClassName?: string;
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
}

export const TextField = forwardRef<ElementRef<typeof MuiTextField>, TextFieldProps>(function TextField(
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
  const theme = useTheme();
  const defaultDir = theme.direction ?? 'rtl';
  const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

  if (hasGate && componentAccessDenied === 'hide' && !allowed) {
    return null;
  }

  const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

  return (
    <MuiTextField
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
