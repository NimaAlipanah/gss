import type { ButtonProps as MuiButtonProps } from "@mui/material/Button";
import type { ComponentAccessSpec } from "../../aligned/componentAccessSpec";

export interface ButtonProps extends Omit<MuiButtonProps, 'variant' | 'color'> {
    variant?: 'primary' | 'secondary' | 'danger';
    icon?: string;
    children: React.ReactNode;
    /**
     * اگر داخل `AuthGuard` باشد، با `hasComponentAccess` هم‌خوان با IAM اعمال می‌شود.
     * بدون کانتکست یا بدون این prop، دکمه مثل حالت عادی رندر می‌شود.
     */
    componentAccess?: ComponentAccessSpec;
    /** وقتی `componentAccess` ست است و کاربر مجاز نیست (پیش‌فرض: مخفی مثل `RequireComponentAccess`). */
    componentAccessDenied?: 'hide' | 'disable';
  }
  