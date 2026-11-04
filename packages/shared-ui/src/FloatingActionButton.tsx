import MuiFab from '@mui/material/Fab';

export interface FloatingActionButtonProps {
  icon: string;
  onClick?: () => void;
  position?: 'bottom-end' | 'bottom-start' | 'top-end' | 'top-start';
  variant?: 'primary' | 'secondary';
  label?: string;
  className?: string;
}

const positionSx = {
  'bottom-end': { bottom: 24, right: 24, left: 'auto', top: 'auto' },
  'bottom-start': { bottom: 24, left: 24, right: 'auto', top: 'auto' },
  'top-end': { top: 24, right: 24, left: 'auto', bottom: 'auto' },
  'top-start': { top: 24, left: 24, right: 'auto', bottom: 'auto' },
};

export function FloatingActionButton({
  icon,
  onClick,
  position = 'bottom-end',
  variant = 'primary',
  label,
  className = '',
}: FloatingActionButtonProps) {
  return (
    <MuiFab
      color={variant === 'primary' ? 'primary' : 'default'}
      onClick={onClick}
      title={label}
      aria-label={label ?? undefined}
      className={className}
      sx={{
        position: 'fixed',
        zIndex: 1200,
        ...positionSx[position],
      }}
    >
      <span className="material-icons" style={{ fontSize: 28 }}>{icon}</span>
    </MuiFab>
  );
}
