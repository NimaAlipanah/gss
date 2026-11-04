import type { SwitchProps } from '../../../types';

export function SwitchFactory({
  BaseSwitch,
  BaseFormControlLabel,
}: {
  BaseSwitch: React.ComponentType<any>;
  BaseFormControlLabel: React.ComponentType<any>;
}) {
  return function Switch({ label, className = '', id, ...rest }: SwitchProps) {
    const fieldId = id ?? `sw-${Math.random().toString(36).slice(2, 9)}`;
    const control = <BaseSwitch id={fieldId} {...rest} />;
    if (label) {
      return (
        <BaseFormControlLabel control={control} label={label} className={className} sx={{ margin: 0 }} />
      );
    }
    return <span className={className}>{control}</span>;
  };
}
