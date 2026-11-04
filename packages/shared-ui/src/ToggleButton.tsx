import type { MouseEvent } from 'react';
import MuiToggleButton from '@mui/material/ToggleButton';
import MuiToggleButtonGroup from '@mui/material/ToggleButtonGroup';

export interface ToggleButtonProps {
  value: string;
  selected: boolean;
  onChange: (value: string) => void;
  children: React.ReactNode;
  icon?: string;
  disabled?: boolean;
  className?: string;
}

export function ToggleButton({
  value,
  selected,
  onChange,
  children,
  icon,
  disabled,
  className = '',
}: ToggleButtonProps) {
  return (
    <MuiToggleButton
      value={value}
      selected={selected}
      onChange={() => onChange(value)}
      disabled={disabled}
      className={className}
      role="radio"
      aria-checked={selected}
      sx={{ textTransform: 'none', fontWeight: 500 }}
    >
      {icon && <span className="material-icons" style={{ fontSize: 18, marginInlineEnd: 6 }}>{icon}</span>}
      {children}
    </MuiToggleButton>
  );
}

export interface ToggleButtonGroupProps {
  value: string | string[] | null;
  onChange: (event: MouseEvent<HTMLElement>, value: string | string[] | null) => void;
  exclusive?: boolean;
  children: React.ReactElement<ToggleButtonProps> | React.ReactElement<ToggleButtonProps>[];
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export function ToggleButtonGroup({
  value,
  onChange,
  exclusive = true,
  children,
  orientation = 'horizontal',
  className = '',
}: ToggleButtonGroupProps) {
  const items = Array.isArray(children) ? children : [children];
  const groupValue = exclusive
    ? (value as string) ?? ''
    : (Array.isArray(value) ? value : value != null ? [value] : []);

  const handleChange = (event: MouseEvent<HTMLElement>, newVal: string | string[] | null) => {
    if (newVal == null) return;
    onChange(event, newVal);
  };

  return (
    <MuiToggleButtonGroup
      value={groupValue}
      exclusive={exclusive}
      onChange={handleChange}
      orientation={orientation}
      className={className}
      role="group"
    >
      {items.map((child) => {
        const { value: childValue, selected: _s, onChange: _o, ...rest } = child.props;
        return (
          <MuiToggleButton key={childValue} value={childValue} sx={{ textTransform: 'none' }}>
            {rest.icon && <span className="material-icons" style={{ fontSize: 18, marginInlineEnd: 6 }}>{rest.icon}</span>}
            {rest.children}
          </MuiToggleButton>
        );
      })}
    </MuiToggleButtonGroup>
  );
}
