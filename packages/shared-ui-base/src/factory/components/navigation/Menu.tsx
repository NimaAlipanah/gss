import { useState } from 'react';
import type { MenuItemProps, MenuProps } from '../../../types';


const anchorMap = {
  'bottom-start': { vertical: 'bottom' as const, horizontal: 'left' as const },
  'bottom-end': { vertical: 'bottom' as const, horizontal: 'right' as const },
  'top-start': { vertical: 'top' as const, horizontal: 'left' as const },
  'top-end': { vertical: 'top' as const, horizontal: 'right' as const },
};

export function MenuFactory({
  BaseMenu,
  BaseMenuItem,
  BaseDivider,
  BaseListItemIcon,
}: {
  BaseMenu: React.ComponentType<any>;
  BaseMenuItem: React.ComponentType<any>;
  BaseDivider: React.ComponentType<any>;
  BaseListItemIcon: React.ComponentType<any>;
}) {
  return function Menu({
    trigger,
    items,
    anchorOrigin = 'bottom-start',
    onClose,
    className = '',
  }: MenuProps) {
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const open = Boolean(anchorEl);
    const handleTrigger = (e: React.MouseEvent<HTMLElement>) => setAnchorEl(open ? null : e.currentTarget);
    const handleClose = () => {
      setAnchorEl(null);
      onClose?.();
    };
    const handleItemClick = (item: MenuItemProps) => {
      item.onClick?.();
      handleClose();
    };
    return (
      <span className={className}>
        <span
          onClick={handleTrigger}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleTrigger(e as unknown as React.MouseEvent<HTMLElement>)}
          style={{ display: 'inline-block', cursor: 'pointer' }}
        >
          {trigger}
        </span>
        <BaseMenu
          open={open}
          anchorEl={anchorEl}
          onClose={handleClose}
          anchorOrigin={anchorMap[anchorOrigin]}
          transformOrigin={{ vertical: 'top', horizontal: anchorOrigin.includes('start') ? 'left' : 'right' }}
          role="menu"
          slotProps={{ paper: { sx: { minWidth: 160 } } }}
        >
          {items.map((item, i) => {
            if (item.divider) return <BaseDivider key={i} sx={{ my: 1 }} />;
            return (
              <BaseMenuItem key={item.id ?? i} disabled={item.disabled} onClick={() => handleItemClick(item)} role="menuitem">
                {item.icon && (
                  <BaseListItemIcon sx={{ minWidth: 36 }}>
                    <span className="material-icons" style={{ fontSize: 20 }}>{item.icon}</span>
                  </BaseListItemIcon>
                )}
                {item.label}
              </BaseMenuItem>
            );
          })}
        </BaseMenu>
      </span>
    );
  };
}
