import MuiBadge from '@mui/material/Badge';

export interface BadgeProps {
  content: React.ReactNode;
  children: React.ReactNode;
  anchorOrigin?: 'top-end' | 'top-start' | 'bottom-end' | 'bottom-start';
  max?: number;
  variant?: 'default' | 'primary' | 'error';
  dot?: boolean;
  invisible?: boolean;
  className?: string;
}

const anchorMap = {
  'top-end': { vertical: 'top' as const, horizontal: 'right' as const },
  'top-start': { vertical: 'top' as const, horizontal: 'left' as const },
  'bottom-end': { vertical: 'bottom' as const, horizontal: 'right' as const },
  'bottom-start': { vertical: 'bottom' as const, horizontal: 'left' as const },
};

export function Badge({
  content,
  children,
  anchorOrigin = 'top-end',
  max = 99,
  variant = 'error',
  dot = false,
  invisible = false,
  className = '',
}: BadgeProps) {
  const color = variant === 'primary' ? 'primary' : variant === 'error' ? 'error' : 'default';
  return (
    <MuiBadge
      badgeContent={dot ? undefined : content}
      variant={dot ? 'dot' : 'standard'}
      max={max}
      anchorOrigin={anchorMap[anchorOrigin]}
      color={color}
      invisible={invisible}
      className={className}
    >
      {children}
    </MuiBadge>
  );
}
