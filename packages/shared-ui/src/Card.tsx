import type { SxProps, Theme } from '@mui/material/styles';
import MuiCard from '@mui/material/Card';
import MuiCardHeader from '@mui/material/CardHeader';
import MuiCardContent from '@mui/material/CardContent';
import MuiCardActions from '@mui/material/CardActions';

export interface CardProps {
  children: React.ReactNode;
  variant?: 'elevation' | 'outlined';
  className?: string;
  sx?: SxProps<Theme>;
}

export function Card({ children, variant = 'outlined', className = '', sx }: CardProps) {
  return (
    <MuiCard
      variant={variant === 'elevation' ? 'elevation' : 'outlined'}
      elevation={variant === 'elevation' ? 2 : 0}
      className={className}
      sx={sx}
    >
      {children}
    </MuiCard>
  );
}

export interface CardHeaderProps {
  title: React.ReactNode;
  subheader?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function CardHeader({ title, subheader, action, className = '' }: CardHeaderProps) {
  return (
    <MuiCardHeader title={title} subheader={subheader} action={action} className={className} />
  );
}

export interface CardContentProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export function CardContent({ children, className = '', sx }: CardContentProps) {
  return (
    <MuiCardContent className={className} sx={sx}>
      {children}
    </MuiCardContent>
  );
}

export interface CardActionsProps {
  children: React.ReactNode;
  className?: string;
}

export function CardActions({ children, className = '' }: CardActionsProps) {
  return <MuiCardActions className={className}>{children}</MuiCardActions>;
}
