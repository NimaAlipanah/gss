import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';
import type { ComponentAccessSpec } from "../../aligned/componentAccessSpec";

export interface TextFieldProps extends Omit<MuiTextFieldProps, 'variant' | 'error'> {
    label?: string;
    error?: string;
    helperText?: string;
    fullWidth?: boolean;
    inputClassName?: string;
    componentAccess?: ComponentAccessSpec;
    componentAccessDenied?: 'hide' | 'disable';
}