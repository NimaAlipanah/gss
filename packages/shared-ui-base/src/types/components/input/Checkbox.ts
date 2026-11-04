import type { ReactNode } from 'react';
import type { CheckboxProps as MuiCheckboxProps } from '@mui/material/Checkbox';
import type { ComponentAccessSpec } from '../../aligned/componentAccessSpec';


export interface CheckboxProps extends Omit<MuiCheckboxProps, 'className'> {
    label?: ReactNode;
    error?: string;
    indeterminate?: boolean;
    className?: string;
    componentAccess?: ComponentAccessSpec;
    componentAccessDenied?: 'hide' | 'disable';
}