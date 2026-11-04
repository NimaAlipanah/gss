import MuiSwitch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';

export interface SwitchProps {
  label?: React.ReactNode;
  className?: string;
  id?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  name?: string;
}

export function Switch({ label, className = '', id, ...rest }: SwitchProps) {
  const fieldId = id ?? `sw-${Math.random().toString(36).slice(2, 9)}`;
  const control = <MuiSwitch id={fieldId} {...rest} />;
  if (label) {
    return (
      <FormControlLabel control={control} label={label} className={className} sx={{ margin: 0 }} />
    );
  }
  return <span className={className}>{control}</span>;
}
