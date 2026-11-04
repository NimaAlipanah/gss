import { Chip } from '@mui/material';

export interface NewProps {
  children?: React.ReactNode;
  label?: string;
  className?: string;
}

export function New({ children, label = 'جدید', className = '' }: NewProps) {
  return (
    <Chip
      label={children ?? label}
      size="small"
      color="success"
      className={className}
      sx={{ fontWeight: 500, fontSize: '0.75rem' }}
    />
  );
}
