import type { DialogProps, BaseDialogProps } from '../../../types';
import { useComponentAccessAllowed } from '../../../helpers';


export function DialogFactory({ BaseDialog }: { BaseDialog: React.ComponentType<BaseDialogProps> }) {
  return function Dialog({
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

    return <BaseDialog open={mergedOpen} {...rest} />;
  }

}
