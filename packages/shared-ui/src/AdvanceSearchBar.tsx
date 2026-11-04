import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Collapse from '@mui/material/Collapse';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Button } from './Button';
import { TextField } from './TextField';
import { NumberField } from './NumberField';
import { DateField } from './DateField';

export type AdvanceSearchFieldType = 'text' | 'number' | 'date' | 'datetime';

export type AdvanceSearchFieldOperator = 'eq' | 'gte' | 'lte' | 'gt' | 'lt';

export type AdvanceSearchFieldSpec = {
  id?: string;
  label: string;
  accessorKey: string;
  type?: AdvanceSearchFieldType;
  /** بازه روی همان ستون: `gte` / `lte` / … → کلید فیلتر `accessorKey__operator` */
  operator?: AdvanceSearchFieldOperator;
};

/** کلید ارسال به API / state (برای دو فیلد با یک accessorKey متفاوت است) */
export function advanceSearchFieldFilterKey(
  f: Pick<AdvanceSearchFieldSpec, 'accessorKey' | 'operator'>,
): string {
  const op = f.operator;
  if (op && op !== 'eq') {
    return `${f.accessorKey}__${op}`;
  }
  return f.accessorKey;
}

export type AdvanceSearchBarSpec = {
  active?: boolean;
  /** `advanced` = فیلد جدا؛ `complex_search` = یک اینپوت، full-text روی همهٔ `fields` (OR) */
  type?: 'simple' | 'advanced' | 'complex_search';
  placeholder?: string;
  fields?: AdvanceSearchFieldSpec[];
  /** اگر true: فرم جستجو پشت دکمهٔ بازشو (نام آیکون material-icons، مثل `search`) */
  toggleable?: boolean;
  toggleLabel?: string;
  /** لایگچر snake_case فونت Material Icons؛ همان قرارداد `muiMaterialIcon` در اسپک فرانت */
  toggleIcon?: string;
};

export function inferAdvanceSearchFieldType(
  accessorKey: string,
  explicit?: AdvanceSearchFieldType,
): AdvanceSearchFieldType {
  if (explicit) return explicit;
  if (/_at$/i.test(accessorKey)) return 'datetime';
  if (/date|_on$/i.test(accessorKey)) return 'date';
  return 'text';
}

function emptyValues(fields: AdvanceSearchFieldSpec[]): Record<string, string> {
  const o: Record<string, string> = {};
  for (const f of fields) o[advanceSearchFieldFilterKey(f)] = '';
  return o;
}

function parseRowDateIso(cell: unknown): string | null {
  if (cell == null) return null;
  const s = String(cell).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

/** فیلتر سمت کلاینت روی یک ردیف (با همان تایپ‌های اسپک و operator) */
export function rowMatchesAdvanceSearch(
  row: Record<string, unknown>,
  filters: Record<string, string>,
  fields: AdvanceSearchFieldSpec[],
): boolean {
  for (const f of fields) {
    const stateKey = advanceSearchFieldFilterKey(f);
    const raw = filters[stateKey]?.trim();
    if (!raw) continue;
    const t = inferAdvanceSearchFieldType(f.accessorKey, f.type);
    const op = f.operator ?? 'eq';
    const cell = row[f.accessorKey];
    if (t === 'number') {
      const want = Number(raw.replace(/,/g, ''));
      if (Number.isNaN(want)) return false;
      const got = Number(cell);
      if (Number.isNaN(got)) return false;
      if (op === 'gte' && got < want) return false;
      if (op === 'lte' && got > want) return false;
      if (op === 'gt' && got <= want) return false;
      if (op === 'lt' && got >= want) return false;
      if (op === 'eq' && got !== want) return false;
    } else if (t === 'date' || t === 'datetime') {
      const bound = raw.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(bound)) return false;
      const rowD = parseRowDateIso(cell);
      if (rowD == null) return false;
      if (op === 'gte' && rowD < bound) return false;
      if (op === 'lte' && rowD > bound) return false;
      if (op === 'gt' && rowD <= bound) return false;
      if (op === 'lt' && rowD >= bound) return false;
      if (op === 'eq' && rowD !== bound) return false;
    } else {
      const hay = String(cell ?? '').toLowerCase();
      if (!hay.includes(raw.toLowerCase())) return false;
    }
  }
  return true;
}

/** یک رشته: اگر در هر یک از accessorKeyهای داده‌شده باشد (substring، بدون حساسیت به حروف) */
export function rowMatchesComplexSearch(
  row: Record<string, unknown>,
  query: string,
  fieldSpecs: Pick<AdvanceSearchFieldSpec, 'accessorKey'>[],
): boolean {
  const q = query.trim();
  if (!q) return true;
  const low = q.toLowerCase();
  return fieldSpecs.some((f) => String(row[f.accessorKey] ?? '').toLowerCase().includes(low));
}

export type AdvanceSearchBarProps = {
  spec: AdvanceSearchBarSpec;
  /** مقدار اولیه پس از اعمال قبلی (کنترل‌شده از والد) */
  appliedValues?: Record<string, string>;
  /** complex_search: متن اعمال‌شده */
  appliedComplexQuery?: string;
  className?: string;
  /** پیشرفته: فیلدبه‌فیلد */
  onApply?: (values: Record<string, string>) => void;
  /** complex_search: یک رشته روی همهٔ فیلدهای اسپک */
  onComplexSearchApply?: (query: string) => void;
};

function hasAppliedSearch(
  spec: AdvanceSearchBarSpec,
  appliedValues: Record<string, string> | undefined,
  appliedComplexQuery: string | undefined,
): boolean {
  if (spec.type === 'complex_search') {
    return Boolean(appliedComplexQuery?.trim());
  }
  if (appliedValues) {
    return Object.values(appliedValues).some((v) => String(v ?? '').trim() !== '');
  }
  return false;
}

export function AdvanceSearchBar(props: AdvanceSearchBarProps) {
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
          <Box className={className} sx={{ width: '100%' }}>
            {inner}
          </Box>
        );
      }
      return (
        <Box className={className} sx={{ width: '100%' }}>
          <Button
            variant="secondary"
            type="button"
            icon={spec.toggleIcon ?? 'search'}
            onClick={() => setPanelOpen((o) => !o)}
            aria-expanded={panelOpen}
          >
            {spec.toggleLabel ?? 'جستجو'}
          </Button>
          <Collapse in={panelOpen} timeout="auto" unmountOnExit={false}>
            <Box sx={{ pt: 2 }}>{inner}</Box>
          </Collapse>
        </Box>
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
      <Stack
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
        <Stack direction="row" sx={{ gap: '8px' }} flexShrink={0} alignItems="center">
          <Button variant="primary" type="button" onClick={handleComplexApply}>
            جستجو
          </Button>
          <Button variant="secondary" type="button" onClick={handleComplexClear}>
            پاک کردن
          </Button>
        </Stack>
      </Stack>,
    );
  }

  if (spec.type !== 'advanced' || !onApply) {
    return null;
  }

  return wrapWithToggle(
    <Stack sx={{ gap: '8px' }}>
      <Typography variant="subtitle2" color="text.secondary">
        {spec.placeholder ?? 'جستجوی پیشرفته'}
      </Typography>
      <Box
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
      </Box>
      <Stack direction="row" sx={{ gap: '8px' }} flexWrap="wrap" useFlexGap alignItems="center">
        <Button variant="primary" type="button" onClick={handleApply}>
          جستجو
        </Button>
        <Button variant="secondary" type="button" onClick={handleClear}>
          پاک کردن
        </Button>
      </Stack>
    </Stack>,
  );
}
