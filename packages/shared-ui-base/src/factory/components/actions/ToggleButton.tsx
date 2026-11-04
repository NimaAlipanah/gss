import type { MouseEvent } from 'react';
import type { ToggleButtonGroupProps, ToggleButtonProps } from '../../../types';


export function ToggleButtonFactory({ BaseToggleButton }: any) {
  return function ToggleButton({
    value,
    selected,
    onChange,
    children,
    icon,
    disabled,
    className = '',
  }: ToggleButtonProps) {
    return (
      <BaseToggleButton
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
      </BaseToggleButton>
    );
  }


}


export const ToggleButtonGroupFactory = ({ BaseToggleButton, BaseToggleButtonGroup }: any) => {

  return function ToggleButtonGroup({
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
      <BaseToggleButtonGroup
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
            <BaseToggleButton key={childValue} value={childValue} sx={{ textTransform: 'none' }}>
              {rest.icon && <span className="material-icons" style={{ fontSize: 18, marginInlineEnd: 6 }}>{rest.icon}</span>}
              {rest.children}
            </BaseToggleButton>
          );
        })}
      </BaseToggleButtonGroup>
    );
  }
}