import MuiCheckbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import type { CheckboxProps as MuiCheckboxProps } from '@mui/material/Checkbox';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

export interface CheckboxProps extends Omit<MuiCheckboxProps, 'className'> {
  label?: React.ReactNode;
  error?: string;
  indeterminate?: boolean;
  className?: string;
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
}

export function Checkbox({
  label,
  error,
  indeterminate,
  className = '',
  id,
  componentAccess,
  componentAccessDenied = 'hide',
  disabled,
  ...rest
}: CheckboxProps) {
  const fieldId = id ?? `cb-${Math.random().toString(36).slice(2, 9)}`;
  const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

  if (hasGate && componentAccessDenied === 'hide' && !allowed) {
    return null;
  }

  const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

  return (
    <div className={className}>
      <FormControlLabel
        control={
          <MuiCheckbox
            id={fieldId}
            indeterminate={indeterminate}
            aria-invalid={!!error}
            disabled={disabled || deniedDisabled}
            {...rest}
          />
        }
        label={label}
      />
      {error && (
        <FormHelperText error id={`${fieldId}-error`} role="alert">
          {error}
        </FormHelperText>
      )}
    </div>
  );
}
