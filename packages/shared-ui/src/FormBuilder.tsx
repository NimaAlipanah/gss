import { useState, useCallback } from 'react';
import { Box } from '@mui/material';
import { TextField } from './TextField';
import { Select } from './Select';
import { Button } from './Button';

export interface FormFieldSpec {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'textarea';
  options?: Array<{ value: string | number; label: string }>;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string | number;
}

export interface FormBuilderProps {
  fields: FormFieldSpec[];
  onSubmit: (values: Record<string, string | number>) => void;
  onCancel?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
}

export function FormBuilder({
  fields,
  onSubmit,
  onCancel,
  submitLabel = 'ذخیره',
  cancelLabel = 'انصراف',
}: FormBuilderProps) {
  const [values, setValues] = useState<Record<string, string | number>>(() => {
    const init: Record<string, string | number> = {};
    fields.forEach((f) => {
      if (f.defaultValue !== undefined) init[f.name] = f.defaultValue;
      else if (f.type === 'number') init[f.name] = '';
      else init[f.name] = '';
    });
    return init;
  });

  const change = useCallback((name: string, value: string | number) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Box sx={{ '& > *': { mb: 2 } }}>
        {fields.map((field) => (
          <Box key={field.name}>
            {field.type === 'text' && (
              <TextField
                id={field.name}
                label={field.label + (field.required ? ' *' : '')}
                value={String(values[field.name] ?? '')}
                onChange={(e) => change(field.name, e.target.value)}
                placeholder={field.placeholder}
                required={field.required}
                fullWidth
              />
            )}
            {field.type === 'number' && (
              <TextField
                id={field.name}
                label={field.label + (field.required ? ' *' : '')}
                type="number"
                value={values[field.name] === '' ? '' : String(values[field.name])}
                onChange={(e) => change(field.name, e.target.value === '' ? '' : Number(e.target.value))}
                placeholder={field.placeholder}
                required={field.required}
                fullWidth
              />
            )}
            {field.type === 'textarea' && (
              <TextField
                id={field.name}
                label={field.label + (field.required ? ' *' : '')}
                value={String(values[field.name] ?? '')}
                onChange={(e) => change(field.name, e.target.value)}
                placeholder={field.placeholder}
                required={field.required}
                fullWidth
                multiline
                rows={3}
              />
            )}
            {field.type === 'select' && (
              <Select
                id={field.name}
                label={field.label + (field.required ? ' *' : '')}
                value={String(values[field.name] ?? '')}
                onChange={(e) => {
                  const v = e.target.value;
                  const opt = field.options?.find((o) => String(o.value) === v);
                  change(field.name, opt?.value ?? v);
                }}
                options={[{ value: '', label: 'انتخاب کنید' }, ...(field.options?.map((o) => ({ value: String(o.value), label: o.label })) ?? [])]}
                required={field.required}
                fullWidth
              />
            )}
          </Box>
        ))}
        <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
          <Button type="submit" variant="primary">
            {submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              {cancelLabel}
            </Button>
          )}
        </Box>
      </Box>
    </form>
  );
}
