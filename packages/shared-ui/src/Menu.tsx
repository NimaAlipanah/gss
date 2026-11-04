import { useState } from 'react';
import MuiMenu from '@mui/material/Menu';
import MuiMenuItem from '@mui/material/MenuItem';
import MuiDivider from '@mui/material/Divider';
import { ListItemIcon } from '@mui/material';

export interface MenuItemProps {
  id?: string;
  label: React.ReactNode;
  icon?: string;
  disabled?: boolean;
  onClick?: () => void;
  divider?: boolean;
}

export interface MenuProps {
  trigger: React.ReactNode;
  items: MenuItemProps[];
  anchorOrigin?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
  onClose?: () => void;
  className?: string;
}

const anchorMap = {
  'bottom-start': { vertical: 'bottom' as const, horizontal: 'left' as const },
  'bottom-end': { vertical: 'bottom' as const, horizontal: 'right' as const },
  'top-start': { vertical: 'top' as const, horizontal: 'left' as const },
  'top-end': { vertical: 'top' as const, horizontal: 'right' as const },
};

export function Menu({
  trigger,
  items,
  anchorOrigin = 'bottom-start',
  onClose,
  className = '',
}: MenuProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleTrigger = (e: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(open ? null : e.currentTarget);
  };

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
      <MuiMenu
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={anchorMap[anchorOrigin]}
        transformOrigin={{ vertical: 'top', horizontal: anchorOrigin.includes('start') ? 'left' : 'right' }}
        role="menu"
        slotProps={{ paper: { sx: { minWidth: 160 } } }}
      >
        {items.map((item, i) => {
          if (item.divider) {
            return <MuiDivider key={i} sx={{ my: 1 }} />;
          }
          return (
            <MuiMenuItem
              key={item.id ?? i}
              disabled={item.disabled}
              onClick={() => handleItemClick(item)}
              role="menuitem"
            >
              {item.icon && (
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <span className="material-icons" style={{ fontSize: 20 }}>{item.icon}</span>
                </ListItemIcon>
              )}
              {item.label}
            </MuiMenuItem>
          );
        })}
      </MuiMenu>
    </span>
  );
}
