import MuiTextField from '@mui/material/TextField';
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';

export interface NumberFieldProps
  extends Omit<MuiTextFieldProps, 'variant' | 'type' | 'error'> {
  label?: string;
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  min?: number;
  max?: number;
  step?: number;
  inputClassName?: string;
}

export function NumberField({
  label,
  error,
  helperText,
  fullWidth,
  id,
  min,
  max,
  step,
  inputClassName,
  inputProps,
  sx,
  ...rest
}: NumberFieldProps) {
  const theme = useTheme();
  const dir = theme.direction ?? 'rtl';
  return (
    <MuiTextField
      id={id}
      type="number"
      label={label}
      error={!!error}
      helperText={error || helperText}
      fullWidth={fullWidth}
      variant="outlined"
      size="small"
      inputProps={{ dir, min, max, step, ...inputProps }}
      sx={sx}
      className={inputClassName}
      {...rest}
    />
  );
}
