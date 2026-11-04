import MuiSlider from '@mui/material/Slider';
import { Box, Typography } from '@mui/material';

export interface SliderProps {
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  valueLabel?: string;
  fullWidth?: boolean;
  className?: string;
  id?: string;
  value?: number | number[];
  onChange?: (e: Event, value: number | number[]) => void;
  disabled?: boolean;
}

export function Slider({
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
    <Box className={className} sx={{ width: fullWidth ? '100%' : 'auto' }}>
      {(label || displayValue != null) && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          {label && (
            <Typography component="label" htmlFor={fieldId} variant="body2" fontWeight={500}>
              {label}
            </Typography>
          )}
          {displayValue != null && (
            <Typography variant="body2" color="text.secondary">{displayValue}</Typography>
          )}
        </Box>
      )}
      <MuiSlider
        id={fieldId}
        min={min}
        max={max}
        step={step}
        value={value ?? min}
        valueLabelDisplay={valueLabel ? 'auto' : 'auto'}
        sx={{ color: 'primary.main' }}
        {...rest}
      />
    </Box>
  );
}
