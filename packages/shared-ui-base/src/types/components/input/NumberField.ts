import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';

export interface NumberFieldProps extends Omit<MuiTextFieldProps, 'variant' | 'type' | 'error'> {
    label?: string;
    error?: string;
    helperText?: string;
    fullWidth?: boolean;
    min?: number;
    max?: number;
    step?: number;
    inputClassName?: string;
}