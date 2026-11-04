import MuiButtonGroup from '@mui/material/ButtonGroup';

export interface ButtonGroupProps {
  children: React.ReactNode;
  orientation?: 'horizontal' | 'vertical';
  attached?: boolean;
  className?: string;
}

export function ButtonGroup({
  children,
  orientation = 'horizontal',
  attached = true,
  className = '',
}: ButtonGroupProps) {
  return (
    <MuiButtonGroup
      orientation={orientation}
      variant={attached ? 'outlined' : 'text'}
      disableElevation
      className={className}
      role="group"
    >
      {children}
    </MuiButtonGroup>
  );
}
