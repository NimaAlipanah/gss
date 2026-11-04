import type { AutocompleteProps as MuiAutocompleteProps } from '@mui/material/Autocomplete';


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
    margin?: 'none' | 'dense' | 'normal';
}
export type LegacyAutocompleteProps = AutocompleteSingleProps | AutocompleteMultipleProps;

export type MuiAutocompleteRootProps = MuiAutocompleteProps<unknown, boolean, boolean, boolean>;

/** Fully-parameterized MUI props for factory `BaseAutocomplete` slots (plain `AutocompleteProps` is generic in MUI 6+). */
export type BaseAutocompleteSlotProps = MuiAutocompleteProps<any, any, any, any>;

export type AutocompleteProps = LegacyAutocompleteProps;
export type AutocompletePropsUnion = LegacyAutocompleteProps | MuiAutocompleteRootProps;
