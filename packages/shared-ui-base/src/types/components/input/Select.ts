import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';

export interface SelectOption {
    value: string;
    label: string;
    disabled?: boolean;
}

/** MUI `TextField` props (native). @see shared-ui-mui6 Select */
export interface SelectProps extends Omit<MuiTextFieldProps, 'variant' | 'select' | 'error'> {
    label?: string;
    options: SelectOption[];
    error?: string;
    helperText?: string;
    fullWidth?: boolean;
    placeholder?: string;
    selectClassName?: string;
}