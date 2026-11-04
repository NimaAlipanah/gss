import type { NumberFieldProps, Theme } from '../../../types';

export function NumberFieldFactory({
  BaseTextField,
  useTheme,
}: {
  BaseTextField: React.ComponentType<any>;
  useTheme: () => Theme;
}) {
  return function NumberField({
    label,
    error,
    helperText,
    fullWidth,
    id,
    min,
    max,
    step,
    inputClassName,
    inputProps,
    sx,
    ...rest
  }: NumberFieldProps) {
    const theme = useTheme();
    const dir = theme.direction ?? 'rtl';
    return (
      <BaseTextField
        id={id}
        type="number"
        label={label}
        error={!!error}
        helperText={error || helperText}
        fullWidth={fullWidth}
        variant="outlined"
        size="small"
        inputProps={{ dir, min, max, step, ...inputProps }}
        sx={sx}
        className={inputClassName}
        {...rest}
      />
    );
  };
}
