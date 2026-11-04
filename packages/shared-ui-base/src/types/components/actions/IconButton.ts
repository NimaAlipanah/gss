import { IconButtonProps as MuiIconButtonProps } from '@mui/material/IconButton';
import { ComponentAccessSpec } from "../../aligned/componentAccessSpec";

export interface IconButtonProps extends MuiIconButtonProps {
    componentAccess?: ComponentAccessSpec;
    componentAccessDenied?: 'hide' | 'disable';
}