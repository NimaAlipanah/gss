import type { CheckboxProps, BaseCheckboxProps, BaseFormControlLabelProps, BaseFormHelperTextProps } from '../../../types';
import { useComponentAccessAllowed } from '../../../helpers';

type CheckboxFactoryDeps = {
  BaseCheckbox: React.ComponentType<BaseCheckboxProps>;
  BaseFormControlLabel: React.ComponentType<BaseFormControlLabelProps>;
  BaseFormHelperText: React.ComponentType<BaseFormHelperTextProps>;
};

export function CheckboxFactory({
  BaseCheckbox,
  BaseFormControlLabel,
  BaseFormHelperText,
}: CheckboxFactoryDeps) {
  return function Checkbox({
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
        <BaseFormControlLabel
          control={
            <BaseCheckbox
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
          <BaseFormHelperText error id={`${fieldId}-error`} role="alert">
            {error}
          </BaseFormHelperText>
        )}
      </div>
    );
  };
}
