import MuiLinearProgress from '@mui/material/LinearProgress';
import MuiCircularProgress from '@mui/material/CircularProgress';

export interface ProgressProps {
  value?: number;
  variant?: 'linear' | 'circular';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = { sm: 24, md: 40, lg: 56 };

export function Progress({
  value,
  variant = 'linear',
  size = 'md',
  className = '',
}: ProgressProps) {
  const clamped = value != null ? Math.min(100, Math.max(0, value)) : undefined;

  if (variant === 'linear') {
    return (
      <MuiLinearProgress
        variant={clamped == null ? 'indeterminate' : 'determinate'}
        value={clamped}
        className={className}
        sx={{ height: size === 'sm' ? 4 : size === 'md' ? 8 : 12, borderRadius: 9999 }}
      />
    );
  }

  return (
    <MuiCircularProgress
      variant={clamped == null ? 'indeterminate' : 'determinate'}
      value={clamped}
      size={sizeMap[size]}
      className={className}
    />
  );
}
