import type { ReactElement, ReactNode } from 'react';

import type { BaseChipProps, ChipProps } from '@integrated-systems/shared-ui-base';




export function ChipFactory({
  BaseChip
}: {
  BaseChip: React.ComponentType<BaseChipProps>;
}) {
  
  function resolveIcon(icon: ChipProps['icon']): ReactElement | undefined {
    if (icon == null) return undefined;
    if (typeof icon === 'string') {
      return (
        <span className="material-icons" style={{ fontSize: 16 }}>
          {icon}
        </span>
      );
    }
    return icon;
  }
  
  /** Maps legacy `sm` / `md` to MUI sizes. */
  function normalizeSize(size: ChipProps['size'] | undefined): BaseChipProps['size'] | undefined {
    if (size === 'sm') return 'small';
    if (size === 'md') return 'medium';
    return size;
  }
  
  return function Chip({
    label,
    icon,
    variant = 'filled',
    size: sizeProp,
    disabled = false,
    className = '',
    sx,
    color = 'default',
    ...rest
  }: ChipProps) {
    const size = normalizeSize(sizeProp);
    const iconEl = resolveIcon(icon);
  
    return (
      <BaseChip
        label={label as ReactNode}
        icon={iconEl}
        variant={variant === 'filled' ? 'filled' : 'outlined'}
        size={size}
        disabled={disabled}
        className={className}
        color={color}
        sx={[
          {
            '& .MuiChip-icon': { marginLeft: 0, marginRight: 0.5 },
            fontWeight: 500,
          },
          ...(Array.isArray(sx) ? sx : sx != null ? [sx] : []),
        ]}
        {...rest}
      />
    );
  }

}