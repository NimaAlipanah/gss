import type { SliderProps } from '../../../types';


export function SliderFactory({
  BaseSlider,
  BaseBox,
  BaseTypography,
}: {
  BaseSlider: React.ComponentType<any>;
  BaseBox: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
}) {
  return function Slider({
    label,
    min = 0,
    max = 100,
    step = 1,
    valueLabel,
    fullWidth,
    className = '',
    id,
    value,
    ...rest
  }: SliderProps) {
    const fieldId = id ?? `sl-${Math.random().toString(36).slice(2, 9)}`;
    const displayValue = valueLabel ?? (typeof value === 'number' ? String(value) : undefined);
    return (
      <BaseBox className={className} sx={{ width: fullWidth ? '100%' : 'auto' }}>
        {(label || displayValue != null) && (
          <BaseBox sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
            {label && (
              <BaseTypography component="label" htmlFor={fieldId} variant="body2" fontWeight={500}>
                {label}
              </BaseTypography>
            )}
            {displayValue != null && (
              <BaseTypography variant="body2" color="text.secondary">{displayValue}</BaseTypography>
            )}
          </BaseBox>
        )}
        <BaseSlider
          id={fieldId}
          min={min}
          max={max}
          step={step}
          value={value ?? min}
          valueLabelDisplay={valueLabel ? 'auto' : 'auto'}
          sx={{ color: 'primary.main' }}
          {...rest}
        />
      </BaseBox>
    );
  };
}
