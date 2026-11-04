import { forwardRef } from 'react';
import type { ForwardRefExoticComponent, RefAttributes } from 'react';
import MuiAutocomplete, {
  type AutocompleteProps as MuiAutocompleteProps,
} from '@mui/material/Autocomplete';
import MuiTextField from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';
import { Chip } from './Chip';
import { TextField } from './TextField';

export interface AutocompleteOption {
  value: string;
  label: string;
}

interface AutocompleteCommonProps {
  options: AutocompleteOption[];
  label?: string;
  placeholder?: string;
  error?: string;
  fullWidth?: boolean;
  filterOptions?: (options: AutocompleteOption[], input: string) => AutocompleteOption[];
  freeSolo?: boolean;
  className?: string;
  inputClassName?: string;
  id?: string;
}

export interface AutocompleteSingleProps extends AutocompleteCommonProps {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
}

export interface AutocompleteMultipleProps extends AutocompleteCommonProps {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
  /** Passed to the inner TextField in multiple mode (default `normal`). */
  margin?: 'none' | 'dense' | 'normal';
}

/** Legacy wrapper API (value/label options + simplified onChange). */
export type LegacyAutocompleteProps = AutocompleteSingleProps | AutocompleteMultipleProps;

type MuiAutocompleteRootProps = MuiAutocompleteProps<unknown, boolean, boolean, boolean>;

const defaultFilter = (opts: AutocompleteOption[], input: string) =>
  !input.trim()
    ? opts
    : opts.filter(
        (o) =>
          o.label.toLowerCase().includes(input.toLowerCase()) ||
          o.value.toLowerCase().includes(input.toLowerCase())
      );

const inputRoundedSx = { '& .MuiOutlinedInput-root': { borderRadius: 1.25 } };

function isAutocompleteOptionRow(o: unknown): o is AutocompleteOption {
  return (
    o !== null &&
    typeof o === 'object' &&
    'value' in o &&
    'label' in o &&
    typeof (o as AutocompleteOption).value === 'string'
  );
}

function isLegacyAutocompleteProps(
  props: LegacyAutocompleteProps | MuiAutocompleteRootProps
): props is LegacyAutocompleteProps {
  const p = props as unknown as Record<string, unknown>;
  if (p.renderInput != null || p.renderOption != null || p.renderTags != null) {
    return false;
  }
  if (typeof p.label === 'string') {
    return true;
  }
  const opts = p.options;
  if (!Array.isArray(opts) || opts.length === 0) {
    return false;
  }
  return isAutocompleteOptionRow(opts[0]);
}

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
      <MuiAutocomplete
        multiple
        id={id}
        options={options}
        getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.label)}
        value={selected}
        onChange={(_, newValue) => {
          onChange(newValue.map((o) => (typeof o === 'string' ? o : o.value)));
        }}
        isOptionEqualToValue={(a, b) => a.value === b.value}
        filterOptions={(opts, { inputValue }) => filterOptions(opts, inputValue)}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            placeholder={placeholder}
            error={error}
            fullWidth={fullWidth}
            margin={margin}
          />
        )}
        renderTags={(tagValue, getTagProps) =>
          tagValue.map((option, index) => {
            const { key, ...tagProps } = getTagProps({ index });
            return (
              <Chip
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
    <MuiAutocomplete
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
        <MuiTextField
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

const AutocompleteInner = forwardRef(function AutocompleteInner(
  props: LegacyAutocompleteProps | MuiAutocompleteRootProps,
  ref: React.Ref<Element>
) {
  if (isLegacyAutocompleteProps(props)) {
    return <LegacyAutocomplete {...props} />;
  }

  const muiProps = props;
  const { sx, ...rest } = muiProps;
  return (
    <MuiAutocomplete
      ref={ref}
      {...rest}
      sx={[inputRoundedSx, ...(Array.isArray(sx) ? sx : sx != null ? [sx] : [])]}
    />
  );
});

/** Legacy-only props union (same as `LegacyAutocompleteProps`). */
export type AutocompleteProps = LegacyAutocompleteProps;

export type AutocompletePropsUnion = LegacyAutocompleteProps | MuiAutocompleteRootProps;

/** MUI-compatible Autocomplete; also supports the legacy `{ options: { value, label }[], onChange(value) }` API when `label` is set or options are value/label objects. */
export const Autocomplete = AutocompleteInner as ForwardRefExoticComponent<
  AutocompletePropsUnion & RefAttributes<HTMLDivElement>
>;
