import MuiDivider from '@mui/material/Divider';
import { Box } from '@mui/material';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  children?: React.ReactNode;
  textAlign?: 'start' | 'center' | 'end';
  className?: string;
}

export function Divider({
  orientation = 'horizontal',
  children,
  textAlign = 'center',
  className = '',
}: DividerProps) {
  if (orientation === 'vertical') {
    return <MuiDivider orientation="vertical" flexItem className={className} role="separator" />;
  }

  if (children != null) {
    const flexDirection = textAlign === 'start' ? 'row' : textAlign === 'end' ? 'row-reverse' : 'row';
    return (
      <Box
        className={className}
        role="separator"
        sx={{ display: 'flex', alignItems: 'center', width: '100%', gap: 1.5, flexDirection }}
      >
        <MuiDivider sx={{ flex: 1 }} />
        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          {children}
        </Box>
        <MuiDivider sx={{ flex: 1 }} />
      </Box>
    );
  }

  return <MuiDivider className={className} role="separator" />;
}
