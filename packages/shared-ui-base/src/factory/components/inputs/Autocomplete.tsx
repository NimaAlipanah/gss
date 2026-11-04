import { forwardRef } from 'react';
import type {
  AutocompleteOption,
  LegacyAutocompleteProps,
  BaseAutocompleteSlotProps,
  BaseTextFieldProps,
  BaseChipProps,
  Theme,
} from '../../../types';
import { defaultFilter, isLegacyAutocompleteProps } from '../../../helpers';


export function AutocompleteFactory({
  BaseAutocomplete,
  BaseTextField,
  BaseChip,
  useTheme,
}:{
  BaseAutocomplete: React.ComponentType<BaseAutocompleteSlotProps>;
  BaseTextField: React.ComponentType<BaseTextFieldProps>;
  BaseChip: React.ComponentType<BaseChipProps>;
  useTheme: () => Theme;
}) {


const inputRoundedSx = { '& .MuiOutlinedInput-root': { borderRadius: 1.25 } };


function LegacyAutocomplete(props: LegacyAutocompleteProps) {
  const theme = useTheme();
  const dir = theme.direction ?? 'rtl';
  const id = props.id ?? `ac-${Math.random().toString(36).slice(2, 9)}`;
  const {
    options,
    label,
    placeholder,
    error,
    fullWidth,
    filterOptions = defaultFilter,
    freeSolo = false,
    className = '',
  } = props;

  if (props.multiple) {
    const { value, onChange, margin = 'normal' } = props;
    const selected = options.filter((o) => value.includes(o.value));

    return (
      <BaseAutocomplete
        multiple
        id={id}
        options={options}
        getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.label)}
        value={selected}
        onChange={(_, newValue) => {
          onChange(
            newValue.map((o: AutocompleteOption | string) =>
              typeof o === 'string' ? o : o.value
            )
          );
        }}
        isOptionEqualToValue={(a, b) => a.value === b.value}
        filterOptions={(opts, { inputValue }) => filterOptions(opts, inputValue)}
        renderInput={(params) => (
          <BaseTextField
            {...params}
            label={label}
            placeholder={placeholder}
            error={!!error}
            fullWidth={fullWidth}
            margin={margin}
          />
        )}
        renderTags={(tagValue, getTagProps) =>
          tagValue.map((option, index) => {
            const { key, ...tagProps } = getTagProps({ index });
            return (
              <BaseChip
                key={key}
                label={typeof option === 'string' ? option : option.label}
                size="small"
                {...tagProps}
              />
            );
          })
        }
        className={className}
        sx={inputRoundedSx}
      />
    );
  }

  const { value, onChange } = props;
  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <BaseAutocomplete
      id={id}
      options={options}
      getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.label)}
      value={selected}
      freeSolo={freeSolo}
      onInputChange={(_, v) => freeSolo && onChange(v)}
      onChange={(_, newValue) => {
        if (typeof newValue === 'string') onChange(newValue);
        else if (newValue) onChange(newValue.value);
        else onChange('');
      }}
      filterOptions={(opts, { inputValue }) => filterOptions(opts, inputValue)}
      renderInput={(params) => (
        <BaseTextField
          {...params}
          label={label}
          placeholder={placeholder}
          error={!!error}
          fullWidth={fullWidth}
          size="small"
          inputProps={{ dir, ...params.inputProps }}
        />
      )}
      className={className}
      sx={inputRoundedSx}
    />
  );
}

return forwardRef(function AutocompleteInner(
  props: LegacyAutocompleteProps | BaseAutocompleteSlotProps,
  ref: React.Ref<Element>
) {
  if (isLegacyAutocompleteProps(props)) {
    return <LegacyAutocomplete {...props} />;
  }

  const muiProps = props;
  const { sx, ...rest } = muiProps;
  return (
    <BaseAutocomplete
      ref={ref}
      {...rest}
      sx={[inputRoundedSx, ...(Array.isArray(sx) ? sx : sx != null ? [sx] : [])]}
    />
  );
});
  
}


/** MUI-compatible Autocomplete; also supports the legacy `{ options: { value, label }[], onChange(value) }` API when `label` is set or options are value/label objects. */
// export const Autocomplete = AutocompleteInner as unknown as typeof MuiAutocomplete;
