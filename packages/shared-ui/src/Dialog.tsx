import type { ComponentPropsWithoutRef } from 'react';
import MuiDialog from '@mui/material/Dialog';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

export type DialogProps = ComponentPropsWithoutRef<typeof MuiDialog> & {
  /**
   * داخل `AuthGuard` با `hasComponentAccess` هم‌خوان با IAM؛ بدون کانتکست یا بدون این prop مثل دیالوگ معمولی است.
   */
  componentAccess?: ComponentAccessSpec;
  /** وقتی `componentAccess` ست است و کاربر مجاز نیست (پیش‌فرض: اصلاً رندر نشود). */
  componentAccessDenied?: 'hide' | 'disable';
};

export function Dialog({
  componentAccess,
  componentAccessDenied = 'hide',
  open,
  ...rest
}: DialogProps) {
  const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);
  const canShow = !hasGate || allowed;

  if (hasGate && componentAccessDenied === 'hide' && !canShow) {
    return null;
  }

  const mergedOpen = Boolean(open && canShow);

  return <MuiDialog open={mergedOpen} {...rest} />;
}
