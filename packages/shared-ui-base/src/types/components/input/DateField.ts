import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';

export type CalendarType = 'shamsi' | 'miladi';

export interface DateFieldProps
  extends Omit<MuiTextFieldProps, 'variant' | 'value' | 'onChange' | 'type' | 'error'> {
  value: string;
  onChange: (value: string) => void;
  calendar?: CalendarType;
  label?: string;
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  required?: boolean;
  disabled?: boolean;
  shamsiYearMin?: number;
  shamsiYearMax?: number;
}