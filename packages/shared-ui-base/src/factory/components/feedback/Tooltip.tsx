import type { TooltipProps, BaseTooltipProps } from '../../../types';


export function TooltipFactory({ BaseTooltip }: { BaseTooltip: React.ComponentType<BaseTooltipProps> }) {
  return function Tooltip({
    title,
    children,
    placement = 'top',
    enterDelay = 0,
    leaveDelay = 0,
    className = '',
    arrow = false,
  }: TooltipProps) {
    return (
      <BaseTooltip
        title={title}
        placement={placement}
        enterDelay={enterDelay}
        leaveDelay={leaveDelay}
        className={className}
        arrow={arrow}
      >
        <span style={{ display: 'inline-flex' }}>{children}</span>
      </BaseTooltip>
    );
  }
}