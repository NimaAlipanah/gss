import type { AutocompleteOption, LegacyAutocompleteProps, BaseAutocompleteSlotProps } from '../../../types';


export const defaultFilter = (opts: AutocompleteOption[], input: string) =>
  !input.trim()
    ? opts
    : opts.filter(
      (o) =>
        o.label.toLowerCase().includes(input.toLowerCase()) ||
        o.value.toLowerCase().includes(input.toLowerCase())
    );


export function isAutocompleteOptionRow(o: unknown): o is AutocompleteOption {
  return (
    o !== null &&
    typeof o === 'object' &&
    'value' in o &&
    'label' in o &&
    typeof (o as AutocompleteOption).value === 'string'
  );
}

export function isLegacyAutocompleteProps(
  props: LegacyAutocompleteProps | BaseAutocompleteSlotProps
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


