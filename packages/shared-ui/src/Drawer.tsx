import MuiDrawer from '@mui/material/Drawer';
import { Box, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  anchor?: 'left' | 'right' | 'top' | 'bottom';
  width?: string;
  variant?: 'temporary' | 'persistent';
  className?: string;
}

export function Drawer({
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
    <MuiDrawer
      open={open}
      onClose={onClose}
      anchor={anchor}
      variant={variant}
      className={className}
      sx={{ '& .MuiDrawer-paper': { ...sizeStyle, boxSizing: 'border-box' } }}
    >
      {children}
    </MuiDrawer>
  );
}

export interface DrawerHeaderProps {
  title?: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

export function DrawerHeader({ title, onClose, className = '' }: DrawerHeaderProps) {
  return (
    <Box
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
        <Typography variant="subtitle1" fontWeight={600}>
          {title}
        </Typography>
      )}
      {onClose && (
        <IconButton size="small" onClick={onClose} aria-label="بستن">
          <CloseIcon fontSize="small" />
        </IconButton>
      )}
    </Box>
  );
}

export interface DrawerContentProps {
  children: React.ReactNode;
  className?: string;
}

export function DrawerContent({ children, className = '' }: DrawerContentProps) {
  return (
    <Box className={className} sx={{ overflow: 'auto', p: 2, color: 'text.secondary' }}>
      {children}
    </Box>
  );
}
