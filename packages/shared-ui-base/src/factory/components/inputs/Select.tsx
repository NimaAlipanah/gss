import type { SelectProps, Theme } from '../../../types';


export function SelectFactory({
  BaseTextField,
  BaseMenuItem,
  useTheme,
}: {
  BaseTextField: React.ComponentType<any>;
  BaseMenuItem: React.ComponentType<any>;
  useTheme: () => Theme;
}) {
  return function Select({
    label,
    options,
    error,
    helperText,
    fullWidth,
    placeholder,
    id,
    selectClassName,
    inputProps,
    sx,
    ...rest
  }: SelectProps) {
    const theme = useTheme();
    const dir = theme.direction ?? 'rtl';
    return (
      <BaseTextField
        id={id}
        select
        label={label}
        error={!!error}
        helperText={error || helperText}
        fullWidth={fullWidth}
        variant="outlined"
        size="small"
        margin="none"
        inputProps={{ dir, ...inputProps }}
        sx={sx}
        className={selectClassName}
        {...rest}
      >
        {placeholder != null && (
          <BaseMenuItem value="">{placeholder}</BaseMenuItem>
        )}
        {options.map((opt) => (
          <BaseMenuItem key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </BaseMenuItem>
        ))}
      </BaseTextField>
    );
  };
}
