import type { RadioGroupProps } from '../../../types';

export function RadioGroupFactory({
  BaseRadio,
  BaseFormControlLabel,
  BaseFormControl,
  BaseFormLabel,
  BaseFormHelperText,
  BaseBox,
}: {
  BaseRadio: React.ComponentType<any>;
  BaseFormControlLabel: React.ComponentType<any>;
  BaseFormControl: React.ComponentType<any>;
  BaseFormLabel: React.ComponentType<any>;
  BaseFormHelperText: React.ComponentType<any>;
  BaseBox: React.ComponentType<any>;
}) {
  return function RadioGroup({
    name,
    value,
    onChange,
    options,
    label,
    error,
    orientation = 'vertical',
    className = '',
  }: RadioGroupProps) {
    return (
      <BaseFormControl className={className} component="fieldset" role="radiogroup" error={!!error}>
        {label && <BaseFormLabel id={`rg-${name}`} sx={{ mb: 0.5 }}>{label}</BaseFormLabel>}
        <BaseBox sx={{ display: 'flex', gap: 2, flexDirection: orientation === 'horizontal' ? 'row' : 'column' }}>
          {options.map((opt) => (
            <BaseFormControlLabel
              key={opt.value}
              value={opt.value}
              control={
                <BaseRadio
                  name={name}
                  checked={value === opt.value}
                  onChange={() => !opt.disabled && onChange(opt.value)}
                  disabled={opt.disabled}
                />
              }
              label={opt.label}
            />
          ))}
        </BaseBox>
        {error && (
          <BaseFormHelperText role="alert">{error}</BaseFormHelperText>
        )}
      </BaseFormControl>
    );
  };
}
