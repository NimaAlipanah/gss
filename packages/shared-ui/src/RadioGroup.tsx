import MuiRadio from '@mui/material/Radio';
import MuiFormControlLabel from '@mui/material/FormControlLabel';
import MuiFormControl from '@mui/material/FormControl';
import MuiFormLabel from '@mui/material/FormLabel';
import MuiFormHelperText from '@mui/material/FormHelperText';
import { Box } from '@mui/material';

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  label?: string;
  error?: string;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export function RadioGroup({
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
    <MuiFormControl className={className} component="fieldset" role="radiogroup" error={!!error}>
      {label && <MuiFormLabel id={`rg-${name}`} sx={{ mb: 0.5 }}>{label}</MuiFormLabel>}
      <Box sx={{ display: 'flex', gap: 2, flexDirection: orientation === 'horizontal' ? 'row' : 'column' }}>
        {options.map((opt) => (
          <MuiFormControlLabel
            key={opt.value}
            value={opt.value}
            control={
              <MuiRadio
                name={name}
                checked={value === opt.value}
                onChange={() => !opt.disabled && onChange(opt.value)}
                disabled={opt.disabled}
              />
            }
            label={opt.label}
          />
        ))}
      </Box>
      {error && (
        <MuiFormHelperText role="alert">{error}</MuiFormHelperText>
      )}
    </MuiFormControl>
  );
}
