import MuiTextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import type { TextFieldProps } from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<TextFieldProps, 'variant' | 'select' | 'error'> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  placeholder?: string;
  selectClassName?: string;
}

export function Select({
  label,
  options,
  error,
  helperText,
  fullWidth,
  placeholder,
  id,
  selectClassName,
  inputProps,
  sx,
  ...rest
}: SelectProps) {
  const theme = useTheme();
  const dir = theme.direction ?? 'rtl';
  return (
    <MuiTextField
      id={id}
      select
      label={label}
      error={!!error}
      helperText={error || helperText}
      fullWidth={fullWidth}
      variant="outlined"
      size="small"
      margin="none"
      inputProps={{ dir, ...inputProps }}
      sx={sx}
      className={selectClassName}
      {...rest}
    >
      {placeholder != null && (
        <MenuItem value="">{placeholder}</MenuItem>
      )}
      {options.map((opt) => (
        <MenuItem key={opt.value} value={opt.value} disabled={opt.disabled}>
          {opt.label}
        </MenuItem>
      ))}
    </MuiTextField>
  );
}
