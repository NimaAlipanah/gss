export type AdvanceSearchFieldType = 'text' | 'number' | 'date' | 'datetime' | 'select';
export type AdvanceSearchFieldOperator = 'eq' | 'gte' | 'lte' | 'gt' | 'lt';
export type AdvanceSearchFieldSpec = {
  id?: string;
  label: string;
  accessorKey: string;
  type?: AdvanceSearchFieldType;
  operator?: AdvanceSearchFieldOperator;
};
export type AdvanceSearchBarSpec = {
  active?: boolean;
  type?: 'simple' | 'advanced' | 'complex_search';
  placeholder?: string;
  fields?: AdvanceSearchFieldSpec[];
  toggleable?: boolean;
  toggleLabel?: string;
  toggleIcon?: string;
};
export type AdvanceSearchBarProps = {
  spec: AdvanceSearchBarSpec;
  appliedValues?: Record<string, string>;
  appliedComplexQuery?: string;
  className?: string;
  onApply?: (values: Record<string, string>) => void;
  onComplexSearchApply?: (query: string) => void;
};