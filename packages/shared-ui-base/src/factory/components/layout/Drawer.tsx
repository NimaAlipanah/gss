import type { DrawerContentProps, DrawerHeaderProps, DrawerProps } from '../../../types';


export function DrawerFactory({
  BaseDrawer,
}: {
  BaseDrawer: React.ComponentType<any>;
}) {
  return function Drawer({
    open,
    onClose,
    children,
    anchor = 'right',
    width = '18rem',
    variant = 'temporary',
    className = '',
  }: DrawerProps) {
    const isVertical = anchor === 'top' || anchor === 'bottom';
    const sizeStyle = isVertical ? { height: width } : { width };
    return (
      <BaseDrawer
        open={open}
        onClose={onClose}
        anchor={anchor}
        variant={variant}
        className={className}
        sx={{ '& .MuiDrawer-paper': { ...sizeStyle, boxSizing: 'border-box' } }}
      >
        {children}
      </BaseDrawer>
    );
  };
}

export function DrawerHeaderFactory({
  BaseBox,
  BaseIconButton,
  BaseTypography,
  CloseIcon,
}: {
  BaseBox: React.ComponentType<any>;
  BaseIconButton: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
  CloseIcon: React.ComponentType<any>;
}) {
  return function DrawerHeader({ title, onClose, className = '' }: DrawerHeaderProps) {
    return (
      <BaseBox
        className={className}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: 1,
          borderColor: 'divider',
          px: 2,
          py: 1.5,
        }}
      >
        {title && (
          <BaseTypography variant="subtitle1" fontWeight={600}>
            {title}
          </BaseTypography>
        )}
        {onClose && (
          <BaseIconButton size="small" onClick={onClose} aria-label="بستن">
            <CloseIcon fontSize="small" />
          </BaseIconButton>
        )}
      </BaseBox>
    );
  };
}

export function DrawerContentFactory({ BaseBox }: { BaseBox: React.ComponentType<any> }) {
  return function DrawerContent({ children, className = '' }: DrawerContentProps) {
    return (
      <BaseBox className={className} sx={{ overflow: 'auto', p: 2, color: 'text.secondary' }}>
        {children}
      </BaseBox>
    );
  };
}
