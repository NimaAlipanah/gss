import MuiSnackbar from '@mui/material/Snackbar';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';

export interface SnackbarProps {
  open: boolean;
  message: string;
  onClose: () => void;
  autoHideDuration?: number;
  anchorOrigin?: 'bottom-center' | 'bottom-start' | 'bottom-end' | 'top-center' | 'top-start' | 'top-end';
  action?: React.ReactNode;
  className?: string;
}

const anchorMap = {
  'bottom-center': { vertical: 'bottom' as const, horizontal: 'center' as const },
  'bottom-start': { vertical: 'bottom' as const, horizontal: 'left' as const },
  'bottom-end': { vertical: 'bottom' as const, horizontal: 'right' as const },
  'top-center': { vertical: 'top' as const, horizontal: 'center' as const },
  'top-start': { vertical: 'top' as const, horizontal: 'left' as const },
  'top-end': { vertical: 'top' as const, horizontal: 'right' as const },
};

export function Snackbar({
  open,
  message,
  onClose,
  autoHideDuration = 6000,
  anchorOrigin = 'bottom-center',
  action,
  className = '',
}: SnackbarProps) {
  return (
    <MuiSnackbar
      open={open}
      autoHideDuration={autoHideDuration <= 0 ? undefined : autoHideDuration}
      onClose={onClose}
      anchorOrigin={anchorMap[anchorOrigin]}
      className={className}
      role="status"
      aria-live="polite"
      action={
        <>
          {action}
          <IconButton size="small" color="inherit" onClick={onClose} aria-label="بستن">
            <CloseIcon fontSize="small" />
          </IconButton>
        </>
      }
      ContentProps={{
        sx: { bgcolor: 'grey.800', color: 'white' },
      }}
      message={message}
    />
  );
}
