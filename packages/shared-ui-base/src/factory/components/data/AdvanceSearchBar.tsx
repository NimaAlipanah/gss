import type { ComponentType, PropsWithoutRef, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdvanceSearchBarProps,
  ButtonProps,
  DateFieldProps,
  NumberFieldProps,
  TextFieldProps,
  BaseCollapseProps,
  BaseStackProps,
  BaseTypographyProps,
  BaseBoxProps,
} from '../../../types';
import {
  hasAppliedSearch, emptyValues, inferAdvanceSearchFieldType, advanceSearchFieldFilterKey
} from '../../../helpers';

/** FC or forwardRef slots: `ComponentType<P>` rejects forwardRef due to legacy `propTypes.ref` typing. */
type Injectable<P> = ComponentType<PropsWithoutRef<P>>;

export const AdvanceSearchBarFactory = ({
  Button, TextField, NumberField, DateField,
  BaseCollapse, BaseStack, BaseTypography, BaseBox,
}: {
  Button: Injectable<ButtonProps>;
  TextField: Injectable<TextFieldProps>;
  NumberField: React.ComponentType<NumberFieldProps>;
  DateField: React.ComponentType<DateFieldProps>;
  BaseCollapse: React.ComponentType<BaseCollapseProps>;
  BaseStack: React.ComponentType<BaseStackProps>;
  BaseTypography: React.ComponentType<BaseTypographyProps>;
  BaseBox: React.ComponentType<BaseBoxProps>;
}) => {
  return function AdvanceSearchBar(props: AdvanceSearchBarProps) {
    const { spec, appliedValues, appliedComplexQuery, className, onApply, onComplexSearchApply } = props;
    const fields = spec.fields ?? [];

    const applied = hasAppliedSearch(spec, appliedValues, appliedComplexQuery);
    const [panelOpen, setPanelOpen] = useState(() => spec.toggleable !== true || applied);

    useEffect(() => {
      if (spec.toggleable === true && applied) {
        setPanelOpen(true);
      }
    }, [applied, spec.toggleable]);

    const wrapWithToggle = useCallback(
      (inner: ReactNode) => {
        if (spec.toggleable !== true) {
          return (
            <BaseBox className={className} sx={{ width: '100%' }}>
              {inner}
            </BaseBox>
          );
        }
        return (
          <BaseBox className={className} sx={{ width: '100%' }}>
            <Button
              variant="secondary"
              type="button"
              icon={spec.toggleIcon ?? 'search'}
              onClick={() => setPanelOpen((o) => !o)}
              aria-expanded={panelOpen}
            >
              {spec.toggleLabel ?? 'جستجو'}
            </Button>
            <BaseCollapse in={panelOpen} timeout="auto" unmountOnExit={false}>
              <BaseBox sx={{ pt: 2 }}>{inner}</BaseBox>
            </BaseCollapse>
          </BaseBox>
        );
      },
      [className, panelOpen, spec.toggleIcon, spec.toggleLabel, spec.toggleable],
    );

    const mergedInitial = useMemo(() => {
      const base = emptyValues(fields);
      if (appliedValues) {
        for (const k of Object.keys(base)) {
          if (appliedValues[k] != null) base[k] = appliedValues[k]!;
        }
      }
      return base;
    }, [fields, appliedValues]);

    const [draft, setDraft] = useState(mergedInitial);

    useEffect(() => {
      setDraft(mergedInitial);
    }, [mergedInitial]);

    const setField = useCallback((key: string, v: string) => {
      setDraft((prev) => ({ ...prev, [key]: v }));
    }, []);

    const handleClear = useCallback(() => {
      const cleared = emptyValues(fields);
      setDraft(cleared);
      onApply?.(cleared);
    }, [fields, onApply]);

    const handleApply = useCallback(() => {
      onApply?.({ ...draft });
    }, [draft, onApply]);

    const [complexDraft, setComplexDraft] = useState(appliedComplexQuery ?? '');

    useEffect(() => {
      setComplexDraft(appliedComplexQuery ?? '');
    }, [appliedComplexQuery]);

    const handleComplexApply = useCallback(() => {
      onComplexSearchApply?.(complexDraft);
    }, [complexDraft, onComplexSearchApply]);

    const handleComplexClear = useCallback(() => {
      setComplexDraft('');
      onComplexSearchApply?.('');
    }, [onComplexSearchApply]);

    if (!spec.active || fields.length === 0) {
      return null;
    }

    if (spec.type === 'complex_search') {
      if (!onComplexSearchApply) return null;
      return wrapWithToggle(
        <BaseStack
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ gap: '8px' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
        >
          <TextField
            label={spec.placeholder ?? 'جستجو'}
            size="small"
            fullWidth
            value={complexDraft}
            onChange={(e) => setComplexDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleComplexApply();
              }
            }}
          />
          <BaseStack direction="row" sx={{ gap: '8px' }} flexShrink={0} alignItems="center">
            <Button variant="primary" type="button" onClick={handleComplexApply}>
              جستجو
            </Button>
            <Button variant="secondary" type="button" onClick={handleComplexClear}>
              پاک کردن
            </Button>
          </BaseStack>
        </BaseStack>,
      );
    }

    if (spec.type !== 'advanced' || !onApply) {
      return null;
    }

    return wrapWithToggle(
      <BaseStack sx={{ gap: '8px' }}>
        <BaseTypography variant="subtitle2" color="text.secondary">
          {spec.placeholder ?? 'جستجوی پیشرفته'}
        </BaseTypography>
        <BaseBox
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
            gap: 2,
          }}
        >
          {fields.map((f) => {
            const t = inferAdvanceSearchFieldType(f.accessorKey, f.type);
            const fk = advanceSearchFieldFilterKey(f);
            const v = draft[fk] ?? '';
            const key = f.id ?? fk;
            if (t === 'number') {
              return (
                <NumberField
                  key={key}
                  label={f.label}
                  size="small"
                  fullWidth
                  value={v}
                  onChange={(e) => setField(fk, e.target.value)}
                />
              );
            }
            if (t === 'date' || t === 'datetime') {
              return (
                <DateField
                  key={key}
                  label={f.label}
                  size="small"
                  fullWidth
                  value={v}
                  onChange={(next) => setField(fk, next)}
                />
              );
            }
            return (
              <TextField
                key={key}
                label={f.label}
                size="small"
                fullWidth
                value={v}
                onChange={(e) => setField(fk, e.target.value)}
              />
            );
          })}
        </BaseBox>
        <BaseStack direction="row" sx={{ gap: '8px' }} flexWrap="wrap" useFlexGap alignItems="center">
          <Button variant="primary" type="button" onClick={handleApply}>
            جستجو
          </Button>
          <Button variant="secondary" type="button" onClick={handleClear}>
            پاک کردن
          </Button>
        </BaseStack>
      </BaseStack>,
    );
  }

}