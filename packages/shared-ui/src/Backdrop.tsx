import MuiBackdrop from '@mui/material/Backdrop';

export interface BackdropProps {
  open: boolean;
  onClick?: () => void;
  invisible?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function Backdrop({
  open,
  onClick,
  invisible = false,
  className = '',
  children,
}: BackdropProps) {
  return (
    <MuiBackdrop
      open={open}
      onClick={onClick}
      invisible={invisible}
      className={className}
      sx={{ zIndex: 1200 }}
    >
      {children}
    </MuiBackdrop>
  );
}
