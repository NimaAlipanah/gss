import { type ReactElement, isValidElement } from 'react';
import type { BaseSnackbarOrigin, SnackbarProps, BaseSnackbarProps, BaseIconButtonProps } from '../../../types';


export function SnackbarFactory({
  BaseSnackbar,
  BaseIconButton,
  CloseIcon
}: {
  BaseSnackbar: React.ComponentType<BaseSnackbarProps>;
  BaseIconButton: React.ComponentType<BaseIconButtonProps>;
  CloseIcon: React.ReactElement;
}) {

  const anchorMap = {
    'bottom-center': { vertical: 'bottom' as const, horizontal: 'center' as const },
    'bottom-start': { vertical: 'bottom' as const, horizontal: 'left' as const },
    'bottom-end': { vertical: 'bottom' as const, horizontal: 'right' as const },
    'top-center': { vertical: 'top' as const, horizontal: 'center' as const },
    'top-start': { vertical: 'top' as const, horizontal: 'left' as const },
    'top-end': { vertical: 'top' as const, horizontal: 'right' as const },
  } satisfies Record<string, BaseSnackbarOrigin>;

  function resolveAnchor(origin: SnackbarProps['anchorOrigin'] | undefined): BaseSnackbarOrigin {
    if (origin == null) return anchorMap['bottom-center'];
    if (typeof origin === 'object') return origin;
    return anchorMap[origin];
  }

  return function Snackbar({
    open,
    message,
    onClose,
    autoHideDuration = 6000,
    anchorOrigin = 'bottom-center',
    action,
    className = '',
    sx,
    children,
  }: SnackbarProps) {
    const customChild = isValidElement(children) ? (children as ReactElement) : undefined;
    const customContent = customChild != null;
    return (
      <BaseSnackbar
        open={open}
        autoHideDuration={autoHideDuration <= 0 ? undefined : autoHideDuration}
        onClose={onClose}
        anchorOrigin={resolveAnchor(anchorOrigin)}
        className={className}
        sx={sx}
        role="status"
        aria-live="polite"
        action={
          <>
            {action}
            <BaseIconButton size="small" color="inherit" onClick={onClose} aria-label="بستن">
              {CloseIcon}
            </BaseIconButton>
          </>
        }
        ContentProps={
          customContent
            ? undefined
            : {
              sx: { bgcolor: 'grey.800', color: 'white' },
            }
        }
        message={customContent ? undefined : (message ?? '')}
      >
        {customChild}
      </BaseSnackbar>
    );
  }

}