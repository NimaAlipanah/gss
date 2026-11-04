import { excelColLetter, type CellValue, type ProColumn, type ProSheet } from './professionalExcel';

export const FILTER_ALL = 'همه';
export const FILTER_SHEET = 'فیلتر';
export const LIST_SHEET = 'فهرست‌ها';

const EFFECT_LIVE = 'محاسبه می‌شود';
const EFFECT_SCOPE = 'فقط توضیح؛ ویرایشش عدد را عوض نمی‌کند';
const EFFECT_CASCADE = 'فهرستش تابع سطح بالاتر است';

export type LiveFieldInput = {
  label: string;
  /** ستون ۱مبنا در برگهٔ داده */
  factCol: number;
  mode?: 'exact' | 'contains';
  initial?: string;
  /** برچسب فیلترهای والد برای فهرست آبشاری (استان → منطقه → مدرسه) */
  cascadeParents?: string[];
};

export type LiveScopeNote = { label: string; value: string };

type LiveField = {
  label: string;
  factCol: number;
  mode: 'exact' | 'contains';
  cell: string;
  criteriaExpr: string;
  selected: string;
  cascadeParents: string[];
};

export type LiveFilterControl = {
  filterSheet: ProSheet;
  listSheet: ProSheet | null;
  fields: LiveField[];
  sumIfs: (
    factSheet: string,
    valueCol: number,
    first: number,
    last: number,
    extra?: Array<{ factCol: number; criteriaExpr: string }>,
  ) => string;
  countIfs: (factSheet: string, first: number, last: number, extra?: Array<{ factCol: number; criteriaExpr: string }>) => string;
  averageIfs: (
    factSheet: string,
    valueCol: number,
    first: number,
    last: number,
    extra?: Array<{ factCol: number; criteriaExpr: string }>,
  ) => string;
  matches: (row: Record<string, CellValue>, columns: ProColumn[], extra?: Array<{ key: string; value: string }>) => boolean;
};

function quoteSheet(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

export function dimText(value: unknown): string {
  const text = value == null ? '' : String(value).trim();
  const safe = (text || '—').replace(/\*/g, '＊').replace(/\?/g, '？').replace(/~/g, '～');
  return safe;
}

export function uniqueSorted(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  out.sort((a, b) => a.localeCompare(b, 'fa'));
  return out;
}

export function columnNumber(columns: ProColumn[], key: string): number {
  const index = columns.findIndex((column) => column.key === key);
  if (index < 0) throw new Error(`ستون ${key} پیدا نشد`);
  return index + 1;
}

function criteriaPairs(
  factSheet: string,
  first: number,
  last: number,
  fields: Array<{ factCol: number; criteriaExpr: string }>,
): string {
  return fields
    .map((field) => {
      const letter = excelColLetter(field.factCol);
      return `${quoteSheet(factSheet)}!$${letter}$${first}:$${letter}$${last},${field.criteriaExpr}`;
    })
    .join(',');
}

function valueRange(factSheet: string, valueCol: number, first: number, last: number): string {
  const letter = excelColLetter(valueCol);
  return `${quoteSheet(factSheet)}!$${letter}$${first}:$${letter}$${last}`;
}

function listAbs(col: number, first: number, last: number): string {
  const letter = excelColLetter(col);
  return `${quoteSheet(LIST_SHEET)}!$${letter}$${first}:$${letter}$${last}`;
}

function listCell(col: number, row: number): string {
  return `${quoteSheet(LIST_SHEET)}!$${excelColLetter(col)}$${row}`;
}

function parentOpen(cell: string): string {
  return `OR(${cell}="",${cell}="${FILTER_ALL}")`;
}

/** فهرست وابسته: MATCH والد در ستون کلید، OFFSET روی ستون مقدار. */
function offsetByParent(parentCell: string, keyCol: number, valueCol: number, first: number, last: number): string {
  const keys = listAbs(keyCol, first, last);
  return `OFFSET(${listCell(valueCol, first)},MATCH(${parentCell},${keys},0)-1,0,COUNTIF(${keys},${parentCell}),1)`;
}

function comboKey(parts: string[]): string {
  return parts.join('|');
}

export function buildLiveFilterControl(input: {
  fact: ProSheet;
  fields: LiveFieldInput[];
  scopeNotes?: LiveScopeNote[];
}): LiveFilterControl {
  const exactColumns = new Set<number>();
  for (const field of input.fields) {
    if ((field.mode ?? 'exact') === 'exact') exactColumns.add(field.factCol);
  }
  for (const factCol of exactColumns) {
    const key = input.fact.columns[factCol - 1]?.key;
    if (!key) continue;
    for (const row of input.fact.rows) row[key] = dimText(row[key]);
  }

  const built: LiveField[] = input.fields.map((field, index) => {
    const mode = field.mode ?? 'exact';
    const cell = `${quoteSheet(FILTER_SHEET)}!$B$${index + 3}`;
    const key = input.fact.columns[field.factCol - 1]?.key ?? '';
    const options =
      mode === 'exact'
        ? uniqueSorted(input.fact.rows.map((row) => dimText(row[key]))).filter((value) => value !== FILTER_ALL)
        : [];
    const raw = (field.initial ?? '').trim();
    const wanted = raw ? dimText(raw) : '';
    const selected =
      mode === 'contains' ? raw : wanted && wanted !== FILTER_ALL && options.includes(wanted) ? wanted : FILTER_ALL;
    const criteriaExpr =
      mode === 'contains'
        ? `IF(${cell}="","*", "*"&${cell}&"*")`
        : `IF(OR(${cell}="",${cell}="${FILTER_ALL}"),"<>",${cell})`;
    return {
      label: field.label,
      factCol: field.factCol,
      mode,
      cell,
      criteriaExpr,
      selected,
      cascadeParents: field.cascadeParents ?? [],
    };
  });

  const exactFields = built.filter((field) => field.mode === 'exact');
  const uniqueColumns = exactFields.map((field) => {
    const key = input.fact.columns[field.factCol - 1]?.key ?? '';
    return [FILTER_ALL, ...uniqueSorted(input.fact.rows.map((row) => String(row[key] ?? ''))).filter((value) => value !== FILTER_ALL)];
  });

  type ComboSpec = {
    field: LiveField;
    parentFields: LiveField[];
    keyCols: number[];
    valueCol: number;
    rows: string[][];
  };
  const comboSpecs: ComboSpec[] = [];
  let nextCol = exactFields.length + 1;
  for (const field of exactFields) {
    if (!field.cascadeParents.length) continue;
    const parentFields = field.cascadeParents
      .map((label) => exactFields.find((item) => item.label === label))
      .filter((item): item is LiveField => Boolean(item));
    if (!parentFields.length) continue;
    const childKey = input.fact.columns[field.factCol - 1]?.key ?? '';
    const parentKeys = parentFields.map((item) => input.fact.columns[item.factCol - 1]?.key ?? '');
    const seen = new Set<string>();
    const rows: string[][] = [];
    for (const factRow of input.fact.rows) {
      const parents = parentKeys.map((key) => dimText(factRow[key]));
      const child = dimText(factRow[childKey]);
      if (!child || child === FILTER_ALL || parents.some((part) => !part || part === FILTER_ALL)) continue;
      const id = comboKey([...parents, child]);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push([...parents, child]);
    }
    rows.sort((a, b) => {
      for (let i = 0; i < a.length; i += 1) {
        const cmp = a[i]!.localeCompare(b[i]!, 'fa');
        if (cmp) return cmp;
      }
      return 0;
    });
    const keyCols = parentFields.map((_, index) => nextCol + index);
    const valueCol = nextCol + parentFields.length;
    comboSpecs.push({ field, parentFields, keyCols, valueCol, rows });
    nextCol = valueCol + 1;
  }

  const listHeight = Math.max(
    1,
    ...uniqueColumns.map((column) => column.length),
    ...comboSpecs.map((spec) => spec.rows.length),
  );
  const listColumns: ProColumn[] = [
    ...exactFields.map((field, index) => ({
      header: field.label,
      key: `c${index}`,
      kind: 'text' as const,
      width: 28,
    })),
    ...comboSpecs.flatMap((spec, specIndex) => [
      ...spec.parentFields.map((parent, index) => ({
        header: `آبشار ${spec.field.label} — ${parent.label}`,
        key: `k${specIndex}_${index}`,
        kind: 'text' as const,
        width: 24,
      })),
      {
        header: `آبشار ${spec.field.label}`,
        key: `v${specIndex}`,
        kind: 'text' as const,
        width: 24,
      },
    ]),
  ];
  const listRows: Array<Record<string, CellValue>> = [];
  for (let rowIndex = 0; rowIndex < listHeight; rowIndex += 1) {
    const row: Record<string, CellValue> = {};
    uniqueColumns.forEach((column, index) => {
      row[`c${index}`] = column[rowIndex] ?? '';
    });
    comboSpecs.forEach((spec, specIndex) => {
      const combo = spec.rows[rowIndex];
      spec.parentFields.forEach((_, index) => {
        row[`k${specIndex}_${index}`] = combo?.[index] ?? '';
      });
      row[`v${specIndex}`] = combo?.[spec.parentFields.length] ?? '';
    });
    listRows.push(row);
  }

  const definedNames: Array<{ name: string; formula: string }> = [];
  const asValidation = (cell: string, formula: string, index: number) => {
    if (formula.length <= 180 && !formula.includes('OFFSET')) return { cell, formula };
    const name = `CascadeF${index}`;
    definedNames.push({ name, formula });
    return { cell, formula: name };
  };

  const validations = exactFields.map((field) => {
    const uniqueIndex = exactFields.indexOf(field);
    const uniqueLast = 2 + (uniqueColumns[uniqueIndex]?.length ?? 1);
    const uniqueRange = listAbs(uniqueIndex + 1, 3, uniqueLast);
    const fallback = uniqueRange;
    const spec = comboSpecs.find((item) => item.field === field);
    const fieldIndex = built.indexOf(field);
    if (!spec || !spec.rows.length) {
      return asValidation(`B${fieldIndex + 3}`, uniqueRange, fieldIndex);
    }
    const first = 3;
    const last = 2 + spec.rows.length;
    const parentCells = spec.parentFields.map((parent) => parent.cell);
    let formula = fallback;
    if (parentCells.length === 1) {
      const parent = parentCells[0]!;
      formula = `IFERROR(IF(${parentOpen(parent)},${fallback},${offsetByParent(parent, spec.keyCols[0]!, spec.valueCol, first, last)}),${fallback})`;
    }
    return asValidation(`B${fieldIndex + 3}`, formula, fieldIndex);
  });

  // Rebuild school (2-parent) formulas with an explicit key column province|region.
  const twoParentSpecs = comboSpecs.filter((spec) => spec.parentFields.length >= 2);
  for (const spec of twoParentSpecs) {
    const helperCol = nextCol;
    nextCol += 1;
    listColumns.push({
      header: `کلید ${spec.field.label}`,
      key: `h_${spec.field.label}`,
      kind: 'text',
      width: 36,
    });
    for (let rowIndex = 0; rowIndex < listRows.length; rowIndex += 1) {
      const combo = spec.rows[rowIndex];
      listRows[rowIndex]![`h_${spec.field.label}`] = combo ? comboKey(combo.slice(0, spec.parentFields.length)) : '';
    }
    const fieldIndex = built.indexOf(spec.field);
    const uniqueIndex = exactFields.indexOf(spec.field);
    const uniqueLast = 2 + (uniqueColumns[uniqueIndex]?.length ?? 1);
    const fallback = listAbs(uniqueIndex + 1, 3, uniqueLast);
    const first = 3;
    const last = 2 + spec.rows.length;
    const prov = spec.parentFields[0]!.cell;
    const region = spec.parentFields[1]!.cell;
    const byProvince = offsetByParent(prov, spec.keyCols[0]!, spec.valueCol, first, last);
    const byBoth = `OFFSET(${listCell(spec.valueCol, first)},MATCH(CONCATENATE(${prov},"|",${region}),${listAbs(helperCol, first, last)},0)-1,0,COUNTIFS(${listAbs(spec.keyCols[0]!, first, last)},${prov},${listAbs(spec.keyCols[1]!, first, last)},${region}),1)`;
    validations[exactFields.indexOf(spec.field)] = asValidation(
      `B${fieldIndex + 3}`,
      `IFERROR(IF(${parentOpen(prov)},${fallback},IF(${parentOpen(region)},${byProvince},${byBoth})),${fallback})`,
      fieldIndex,
    );
  }

  const filterRows: Array<Record<string, CellValue>> = built.map((field) => ({
    label: field.label,
    value: field.selected,
    effect: field.mode === 'contains' ? 'جستجوی بخشی از نام' : field.cascadeParents.length ? EFFECT_CASCADE : EFFECT_LIVE,
  }));
  const notes = input.scopeNotes ?? [];
  if (notes.length) {
    filterRows.push({ label: 'محدودهٔ دریافت از سامانه', value: '', effect: EFFECT_SCOPE });
    for (const note of notes) {
      filterRows.push({ label: note.label, value: note.value, effect: EFFECT_SCOPE });
    }
  }

  const filterSheet: ProSheet = {
    name: FILTER_SHEET,
    title:
      'اول استان را انتخاب کنید تا فهرست منطقه فقط همان استان باشد؛ بعد مدرسه فقط همان منطقه. «همه» یا خانهٔ خالی یعنی بدون محدودیت. ردیف‌های «فقط توضیح» موقع دریافت فایل اعمال شده‌اند.',
    autoFilter: false,
    columns: [
      { header: 'فیلتر', key: 'label', kind: 'text', width: 32 },
      { header: 'مقدار', key: 'value', kind: 'text', width: 36 },
      { header: 'اثر روی عددها', key: 'effect', kind: 'text', width: 42 },
    ],
    rows: filterRows,
    validations,
    definedNames,
  };
  const listSheet: ProSheet | null = exactFields.length
    ? {
        name: LIST_SHEET,
        title: 'فهرست مقدارهای مجاز و ترکیب‌های آبشاری استان / منطقه / مدرسه',
        hidden: true,
        autoFilter: false,
        columns: listColumns,
        rows: listRows,
      }
    : null;

  const withExtra = (extra?: Array<{ factCol: number; criteriaExpr: string }>) => [
    ...built.map((field) => ({ factCol: field.factCol, criteriaExpr: field.criteriaExpr })),
    ...(extra ?? []),
  ];

  return {
    filterSheet,
    listSheet,
    fields: built,
    sumIfs(factSheet, valueCol, first, last, extra) {
      if (last < first) return '0';
      const rest = criteriaPairs(factSheet, first, last, withExtra(extra));
      const values = valueRange(factSheet, valueCol, first, last);
      return rest ? `SUMIFS(${values},${rest})` : `SUM(${values})`;
    },
    countIfs(factSheet, first, last, extra) {
      if (last < first) return '0';
      const rest = criteriaPairs(factSheet, first, last, withExtra(extra));
      return rest ? `COUNTIFS(${rest})` : `${Math.max(0, last - first + 1)}`;
    },
    averageIfs(factSheet, valueCol, first, last, extra) {
      if (last < first) return '0';
      const rest = criteriaPairs(factSheet, first, last, withExtra(extra));
      const values = valueRange(factSheet, valueCol, first, last);
      return rest ? `IFERROR(AVERAGEIFS(${values},${rest}),0)` : `IFERROR(AVERAGE(${values}),0)`;
    },
    matches(row, columns, extra) {
      for (const field of built) {
        const key = columns[field.factCol - 1]?.key;
        if (!key) continue;
        if (field.mode === 'contains') {
          if (!field.selected) continue;
          if (!String(row[key] ?? '').includes(field.selected)) return false;
          continue;
        }
        if (!field.selected || field.selected === FILTER_ALL) continue;
        if (String(row[key] ?? '') !== field.selected) return false;
      }
      for (const item of extra ?? []) {
        if (String(row[item.key] ?? '') !== item.value) return false;
      }
      return true;
    },
  };
}
