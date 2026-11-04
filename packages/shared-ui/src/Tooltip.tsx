import MuiTooltip from '@mui/material/Tooltip';

export interface TooltipProps {
  title: string;
  children: React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  enterDelay?: number;
  leaveDelay?: number;
  className?: string;
}

export function Tooltip({
  title,
  children,
  placement = 'top',
  enterDelay = 0,
  leaveDelay = 0,
  className = '',
}: TooltipProps) {
  return (
    <MuiTooltip
      title={title}
      placement={placement}
      enterDelay={enterDelay}
      leaveDelay={leaveDelay}
      className={className}
    >
      <span style={{ display: 'inline-flex' }}>{children}</span>
    </MuiTooltip>
  );
}
