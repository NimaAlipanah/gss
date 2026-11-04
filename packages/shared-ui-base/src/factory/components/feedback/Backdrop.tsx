import type { BackdropProps, BaseBackdropProps } from '../../../types';


export function BackdropFactory({ BaseBackdrop }: { BaseBackdrop: React.ComponentType<BaseBackdropProps> }) {
  return function Backdrop({
    open,
    onClick,
    invisible = false,
    className = '',
    children,
  }: BackdropProps) {
    return (
      <BaseBackdrop
        open={open}
        onClick={onClick}
        invisible={invisible}
        className={className}
        sx={{ zIndex: 1200 }}
      >
        {children}
      </BaseBackdrop>
    );
  }

}
