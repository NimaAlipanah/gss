import { downloadProfessionalWorkbook, placeDashboardCharts, type ProSheet } from './professionalExcel';
import {
  buildLiveFilterControl,
  columnNumber,
  dimText,
  uniqueSorted,
} from './excelLiveFilter';

type SurveyOption = { value?: string; label?: string };
type SurveyQuestion = { key?: string; label?: string; options?: SurveyOption[] };
type SurveyItem = Record<string, unknown>;

export type SurveyExcelPayload = {
  items?: SurveyItem[];
  catalog?: SurveyQuestion[];
  initialFilters?: {
    province?: string;
    region?: string;
    school?: string;
    className?: string;
    location?: string;
    orgType?: string;
    activity?: string;
    scope?: string;
    gender?: string;
    permit?: string;
    search?: string;
  };
};

const SCORE: Record<string, number> = {
  excellent: 4,
  good: 3,
  average: 2,
  poor: 1,
  '1_per_week': 1,
  '2_per_week': 2,
  '3_per_week': 3,
  not_done: 0,
};

const FACT = 'پاسخ اسمی';

function ymd(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function text(value: unknown): string {
  return value == null ? '' : String(value);
}

function faGender(value: unknown): string {
  const g = text(value).toLowerCase();
  if (!g) return '';
  if (g === 'female' || g === 'f' || g === '2' || g.includes('دختر')) return 'دختر';
  if (g === 'male' || g === 'm' || g === '1' || g.includes('پسر')) return 'پسر';
  return text(value);
}

function faScope(value: unknown): string {
  const s = text(value).toLowerCase();
  if (s.includes('inside') || s.includes('داخل')) return 'داخل هنرستان';
  if (s.includes('outside') || s.includes('خارج')) return 'خارج هنرستان';
  return text(value);
}

function faOrg(value: unknown): string {
  const t = text(value).toLowerCase();
  if (t === 'private' || t.includes('خصوص')) return 'خصوصی';
  if (t === 'governmental' || t === 'public' || t.includes('دولت')) return 'دولتی';
  return text(value);
}

function answerRaw(item: SurveyItem, key: string): string {
  const answers = (item.answers && typeof item.answers === 'object' ? item.answers : {}) as Record<string, unknown>;
  let raw = text(answers[key]);
  if (!raw && Array.isArray(item.responses)) {
    const found = (item.responses as Array<{ key?: string; answer?: string }>).find((row) => row?.key === key);
    raw = text(found?.answer);
  }
  return raw;
}

function answerLabel(item: SurveyItem, key: string, catalog: SurveyQuestion[]): string {
  const raw = answerRaw(item, key);
  if (!raw) return '';
  const question = catalog.find((q) => q.key === key);
  const option = question?.options?.find((o) => o.value === raw);
  return option?.label || raw;
}

function validDate(value: unknown): Date | null {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

function jalaliMonth(value: unknown): string {
  const d = validDate(value);
  if (!d) return '';
  const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'Asia/Tehran',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  return year && month ? `${year}/${month}` : '';
}

const WEEKDAY_ORDER = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

function jalaliWeekday(value: unknown): string {
  const d = validDate(value);
  if (!d) return '';
  return new Intl.DateTimeFormat('fa-IR', { weekday: 'long', timeZone: 'Asia/Tehran' }).format(d);
}

function quoteSheet(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

export async function downloadSurveyResultsWorkbook(payload: SurveyExcelPayload): Promise<void> {
  const catalog = payload.catalog ?? [];
  const initial = payload.initialFilters ?? {};
  const items = payload.items ?? [];
  const answerCols = catalog.flatMap((question, index) => {
    const label = question.label || question.key || `سؤال ${index + 1}`;
    return [
      { header: label, key: `a${index}`, kind: 'text' as const, width: 22 },
      { header: `امتیاز ${label}`, key: `score${index}`, kind: 'decimal' as const, width: 14 },
    ];
  });
  const factColumns: ProSheet['columns'] = [
    { header: 'نام هنرجو', key: 'studentName', kind: 'text', width: 24 },
    { header: 'استان', key: 'province', kind: 'text' },
    { header: 'منطقه', key: 'region', kind: 'text' },
    { header: 'مدرسه', key: 'school', kind: 'text', width: 24 },
    { header: 'کلاس', key: 'className', kind: 'text', width: 22 },
    { header: 'محل کارآموزی', key: 'location', kind: 'text', width: 24 },
    { header: 'نوع مرکز', key: 'orgType', kind: 'text' },
    { header: 'زمینه فعالیت', key: 'activity', kind: 'text' },
    { header: 'محل اجرا', key: 'scope', kind: 'text' },
    { header: 'جنسیت', key: 'gender', kind: 'text' },
    { header: 'مجوز دوره', key: 'permit', kind: 'text', width: 28 },
    { header: 'جستجو', key: 'search', kind: 'text', width: 28 },
    { header: 'تاریخ ثبت', key: 'submittedAt', kind: 'datetime', width: 20 },
    { header: 'ماه ثبت', key: 'month', kind: 'text', width: 12 },
    { header: 'روز هفته', key: 'weekday', kind: 'text', width: 12 },
    { header: 'میانگین امتیاز', key: 'rowAvg', kind: 'decimal' },
    ...answerCols,
  ];
  const factRows = items.map((item) => {
    const row: Record<string, string | number | Date | null> = {
      studentName: text(item.studentName),
      province: text(item.province),
      region: text(item.region),
      school: text(item.school),
      className: text(item.className),
      location: text(item.locationOrgName),
      orgType: faOrg(item.orgType),
      activity: text(item.activityField),
      scope: faScope(item.locationScope),
      gender: faGender(item.gender),
      permit: text(item.coursePermissionTitle || item.coursePermissionId),
      submittedAt: text(item.submittedAt) || null,
      month: jalaliMonth(item.submittedAt),
      weekday: jalaliWeekday(item.submittedAt),
      search: '',
      rowAvg: null,
    };
    const scores: number[] = [];
    catalog.forEach((question, index) => {
      const key = question.key || '';
      const label = answerLabel(item, key, catalog);
      row[`a${index}`] = label ? dimText(label) : '';
      const raw = answerRaw(item, key);
      if (raw in SCORE) {
        const score = SCORE[raw] ?? 0;
        row[`score${index}`] = score;
        scores.push(score);
      } else {
        row[`score${index}`] = null;
      }
    });
    row.rowAvg = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;
    row.search = [row.studentName, row.className, row.location, row.permit, row.activity, row.province, row.region, row.school]
      .map((part) => text(part))
      .filter(Boolean)
      .join(' ');
    return row;
  });
  const fact: ProSheet = {
    name: FACT,
    title: 'ریز پاسخ هر هنرجو. فیلتر سرستون فقط همین جدول را پنهان می‌کند؛ شاخص و نمودار از برگهٔ فیلتر حساب می‌شود.',
    columns: factColumns,
    rows: factRows,
  };
  const col = (key: string) => columnNumber(factColumns, key);
  const control = buildLiveFilterControl({
    fact,
    fields: [
      { label: 'استان', factCol: col('province'), initial: initial.province },
      { label: 'منطقه', factCol: col('region'), initial: initial.region },
      { label: 'مدرسه', factCol: col('school'), initial: initial.school },
      { label: 'کلاس', factCol: col('className'), initial: initial.className },
      { label: 'محل کارآموزی', factCol: col('location'), initial: initial.location },
      { label: 'نوع مرکز', factCol: col('orgType'), initial: initial.orgType },
      { label: 'زمینه فعالیت', factCol: col('activity'), initial: initial.activity },
      { label: 'محل اجرا', factCol: col('scope'), initial: initial.scope },
      { label: 'جنسیت', factCol: col('gender'), initial: initial.gender },
      { label: 'مجوز دوره', factCol: col('permit'), initial: initial.permit },
      { label: 'ماه ثبت', factCol: col('month') },
      { label: 'جستجو', factCol: col('search'), mode: 'contains', initial: initial.search },
    ],
    scopeNotes: [{ label: 'دادهٔ فایل', value: 'همهٔ پاسخ‌های در دسترس نقش شما، نه فقط ردیف‌های روی صفحه' }],
  });
  const first = 3;
  const last = 2 + factRows.length;
  const matched = (extra?: Array<{ key: string; value: string }>) => factRows.filter((row) => control.matches(row, factColumns, extra));
  const avgOf = (rows: Array<Record<string, string | number | Date | null>>, key: string) => {
    const nums = rows.map((row) => row[key]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
    if (!nums.length) return 0;
    return nums.reduce((sum, value) => sum + value, 0) / nums.length;
  };

  const questionLast = 2 + Math.max(catalog.length, 1);
  const dashboardRows = [
    { label: 'تعداد پاسخ‌دهنده', value: matched().length, formula: control.countIfs(FACT, first, last), numFmt: '#,##0' },
    {
      label: 'میانگین کل از ۴',
      value: avgOf(matched(), 'rowAvg'),
      formula: control.averageIfs(FACT, col('rowAvg'), first, last),
      numFmt: '0.00',
    },
    {
      label: 'سؤال‌های با میانگین ۳ به بالا',
      value: 0,
      formula: catalog.length ? `COUNTIF(${quoteSheet('میانگین سوالات')}!$B$3:$B$${questionLast},">=3")` : '0',
      numFmt: '#,##0',
    },
    {
      label: 'سؤال‌های ضعیف (میانگین زیر ۲)',
      value: 0,
      formula: catalog.length
        ? `COUNTIFS(${quoteSheet('میانگین سوالات')}!$B$3:$B$${questionLast},">0",${quoteSheet('میانگین سوالات')}!$B$3:$B$${questionLast},"<2")`
        : '0',
      numFmt: '#,##0',
    },
    {
      label: 'پاسخ‌دهندهٔ راضی (میانگین ۳ به بالا)',
      value: matched().filter((row) => Number(row.rowAvg) >= 3).length,
      formula: control.countIfs(FACT, first, last, [{ factCol: col('rowAvg'), criteriaExpr: '">=3"' }]),
      numFmt: '#,##0',
    },
    {
      label: 'سهم پاسخ‌دهندهٔ راضی',
      value: 0,
      formula: 'IF(B3=0,0,B7/B3)',
      numFmt: '0.0%',
    },
    {
      label: 'پاسخ‌دهندهٔ ناراضی (میانگین زیر ۲)',
      value: matched().filter((row) => row.rowAvg != null && Number(row.rowAvg) < 2).length,
      formula: control.countIfs(FACT, first, last, [{ factCol: col('rowAvg'), criteriaExpr: '"<2"' }]),
      numFmt: '#,##0',
    },
    {
      label: 'سهم پاسخ‌دهندهٔ ناراضی',
      value: 0,
      formula: 'IF(B3=0,0,B9/B3)',
      numFmt: '0.0%',
    },
    {
      label: 'بهترین میانگین سؤال',
      value: 0,
      formula: catalog.length ? `MAX(${quoteSheet('میانگین سوالات')}!$B$3:$B$${questionLast})` : '0',
      numFmt: '0.00',
    },
    {
      label: 'ضعیف‌ترین میانگین سؤال',
      value: 0,
      formula: catalog.length ? `MIN(${quoteSheet('میانگین سوالات')}!$B$3:$B$${questionLast})` : '0',
      numFmt: '0.00',
    },
    {
      label: 'پاسخ پسران',
      value: matched().filter((row) => row.gender === 'پسر').length,
      formula: control.countIfs(FACT, first, last, [{ factCol: col('gender'), criteriaExpr: '"پسر"' }]),
      numFmt: '#,##0',
    },
    {
      label: 'پاسخ دختران',
      value: matched().filter((row) => row.gender === 'دختر').length,
      formula: control.countIfs(FACT, first, last, [{ factCol: col('gender'), criteriaExpr: '"دختر"' }]),
      numFmt: '#,##0',
    },
    {
      label: 'میانگین پسران',
      value: avgOf(matched([{ key: 'gender', value: 'پسر' }]), 'rowAvg'),
      formula: control.averageIfs(FACT, col('rowAvg'), first, last, [{ factCol: col('gender'), criteriaExpr: '"پسر"' }]),
      numFmt: '0.00',
    },
    {
      label: 'میانگین دختران',
      value: avgOf(matched([{ key: 'gender', value: 'دختر' }]), 'rowAvg'),
      formula: control.averageIfs(FACT, col('rowAvg'), first, last, [{ factCol: col('gender'), criteriaExpr: '"دختر"' }]),
      numFmt: '0.00',
    },
  ];

  const questionSheet: ProSheet = {
    name: 'میانگین سوالات',
    title: 'میانگین هر سؤال از ۴، وصل به برگهٔ فیلتر',
    autoFilter: false,
    columns: [
      { header: 'سؤال', key: 'label', kind: 'text', width: 42 },
      {
        header: 'میانگین از ۴',
        key: 'avg',
        kind: 'formula',
        numFmt: '0.00',
        formula: (excelRow) => control.averageIfs(FACT, col(`score${excelRow - 3}`), first, last),
      },
      {
        header: 'درصد از سقف',
        key: 'pct',
        kind: 'formula',
        numFmt: '0.0%',
        formula: (excelRow) => `IF(B${excelRow}=0,0,B${excelRow}/4)`,
      },
      {
        header: 'تعداد پاسخ',
        key: 'answered',
        kind: 'formula',
        numFmt: '#,##0',
        formula: (r) => control.countIfs(FACT, first, last, [{ factCol: col(`score${r - 3}`), criteriaExpr: '">=0"' }]),
      },
      {
        header: 'پاسخ مطلوب (۳ و ۴)',
        key: 'strong',
        kind: 'formula',
        numFmt: '#,##0',
        formula: (r) => control.countIfs(FACT, first, last, [{ factCol: col(`score${r - 3}`), criteriaExpr: '">=3"' }]),
      },
      {
        header: 'پاسخ ضعیف (۰ و ۱)',
        key: 'weak',
        kind: 'formula',
        numFmt: '#,##0',
        formula: (r) => control.countIfs(FACT, first, last, [{ factCol: col(`score${r - 3}`), criteriaExpr: '"<2"' }]),
      },
      {
        header: 'درصد مطلوب',
        key: 'strongPct',
        kind: 'formula',
        numFmt: '0.0%',
        formula: (r) => `IF(D${r}=0,0,E${r}/D${r})`,
      },
      {
        header: 'درصد ضعیف',
        key: 'weakPct',
        kind: 'formula',
        numFmt: '0.0%',
        formula: (r) => `IF(D${r}=0,0,F${r}/D${r})`,
      },
      {
        header: 'رضایت خالص',
        key: 'net',
        kind: 'formula',
        numFmt: '0.0%;[Red]-0.0%',
        formula: (r) => `G${r}-H${r}`,
      },
      {
        header: 'رتبه',
        key: 'rank',
        kind: 'formula',
        numFmt: '0',
        formula: (r) => `RANK(B${r},$B$3:$B$${questionLast},0)`,
      },
    ],
    rows: catalog.map((question, index) => {
      const rows = matched();
      const scores = rows.map((row) => row[`score${index}`]).filter((v): v is number => typeof v === 'number');
      const avg = avgOf(rows, `score${index}`);
      const strong = scores.filter((v) => v >= 3).length;
      const weak = scores.filter((v) => v < 2).length;
      return {
        label: question.label || question.key || `سؤال ${index + 1}`,
        avg,
        pct: avg / 4,
        answered: scores.length,
        strong,
        weak,
        strongPct: scores.length ? strong / scores.length : 0,
        weakPct: scores.length ? weak / scores.length : 0,
        net: scores.length ? (strong - weak) / scores.length : 0,
        rank: 0,
      };
    }),
  };
  dashboardRows[2]!.value = questionSheet.rows.filter((row) => Number(row.avg) >= 3).length;
  dashboardRows[3]!.value = questionSheet.rows.filter((row) => Number(row.avg) > 0 && Number(row.avg) < 2).length;

  const optionRows = catalog.flatMap((question, index) => {
    const fromCatalog = (question.options ?? []).map((option) => dimText(option.label || option.value || '')).filter(Boolean);
    const fromData = factRows.map((row) => text(row[`a${index}`])).filter(Boolean);
    return uniqueSorted([...fromCatalog, ...fromData].filter((value) => value !== 'همه')).map((option) => ({
      question: question.label || question.key || `سؤال ${index + 1}`,
      option,
      questionIndex: index,
    }));
  });
  const optionsSheet: ProSheet = {
    name: 'توزیع گزینه‌ها',
    title: 'تعداد هر گزینه با فیلتر زنده',
    autoFilter: false,
    columns: [
      { header: 'سؤال', key: 'question', kind: 'text', width: 42 },
      { header: 'گزینه', key: 'option', kind: 'text', width: 24 },
      {
        header: 'تعداد',
        key: 'count',
        kind: 'formula',
        numFmt: '#,##0',
        formula: (excelRow) => {
          const item = optionRows[excelRow - 3];
          if (!item) return '0';
          return control.countIfs(FACT, first, last, [
            { factCol: col(`a${item.questionIndex}`), criteriaExpr: `${quoteSheet('توزیع گزینه‌ها')}!$B${excelRow}` },
          ]);
        },
      },
      {
        header: 'درصد',
        key: 'pct',
        kind: 'formula',
        numFmt: '0.0%',
        formula: (excelRow) => `IF(${quoteSheet('داشبورد')}!$B$3=0,0,C${excelRow}/${quoteSheet('داشبورد')}!$B$3)`,
      },
    ],
    rows: optionRows.map((item) => {
      const count = matched([{ key: `a${item.questionIndex}`, value: item.option }]).length;
      const total = matched().length;
      return { question: item.question, option: item.option, count, pct: total ? count / total : 0 };
    }),
  };

  const perQuestion = catalog.map((question, index) => {
    const options = uniqueSorted(
      [
        ...(question.options ?? []).map((option) => dimText(option.label || option.value || '')),
        ...factRows.map((row) => text(row[`a${index}`])),
      ].filter((value) => value && value !== 'همه'),
    );
    const name = `س${index + 1}`;
    const sheet: ProSheet = {
      name,
      title: question.label || `سؤال ${index + 1}`,
      autoFilter: false,
      columns: [
        { header: 'گزینه', key: 'title', kind: 'text', width: 28 },
        {
          header: 'تعداد',
          key: 'count',
          kind: 'formula',
          numFmt: '#,##0',
          formula: (excelRow) =>
            control.countIfs(FACT, first, last, [{ factCol: col(`a${index}`), criteriaExpr: `${quoteSheet(name)}!$A${excelRow}` }]),
        },
        {
          header: 'درصد',
          key: 'pct',
          kind: 'formula',
          numFmt: '0.0%',
          formula: (excelRow) => `IF(${quoteSheet('داشبورد')}!$B$3=0,0,B${excelRow}/${quoteSheet('داشبورد')}!$B$3)`,
        },
        ...(['پسر', 'دختر'] as const).map((gender) => ({
          header: `پاسخ ${gender === 'پسر' ? 'پسران' : 'دختران'}`,
          key: `g_${gender}`,
          kind: 'formula' as const,
          numFmt: '#,##0',
          formula: (excelRow: number) =>
            control.countIfs(FACT, first, last, [
              { factCol: col(`a${index}`), criteriaExpr: `${quoteSheet(name)}!$A${excelRow}` },
              { factCol: col('gender'), criteriaExpr: `"${gender}"` },
            ]),
        })),
        ...(['داخل هنرستان', 'خارج هنرستان'] as const).map((scope) => ({
          header: `پاسخ ${scope}`,
          key: `s_${scope}`,
          kind: 'formula' as const,
          numFmt: '#,##0',
          formula: (excelRow: number) =>
            control.countIfs(FACT, first, last, [
              { factCol: col(`a${index}`), criteriaExpr: `${quoteSheet(name)}!$A${excelRow}` },
              { factCol: col('scope'), criteriaExpr: `"${scope}"` },
            ]),
        })),
      ],
      rows: options.map((option) => {
        const count = matched([{ key: `a${index}`, value: option }]).length;
        const total = matched().length;
        return {
          title: option,
          count,
          pct: total ? count / total : 0,
          g_پسر: matched([{ key: `a${index}`, value: option }, { key: 'gender', value: 'پسر' }]).length,
          g_دختر: matched([{ key: `a${index}`, value: option }, { key: 'gender', value: 'دختر' }]).length,
          's_داخل هنرستان': matched([{ key: `a${index}`, value: option }, { key: 'scope', value: 'داخل هنرستان' }]).length,
          's_خارج هنرستان': matched([{ key: `a${index}`, value: option }, { key: 'scope', value: 'خارج هنرستان' }]).length,
        };
      }),
    };
    return { sheet, title: sheet.title };
  });

  const groupSheet = (name: string, title: string, key: string, order?: string[]): ProSheet => {
    let labels = uniqueSorted(factRows.map((row) => text(row[key])).filter((value) => value && value !== 'همه'));
    if (order) labels = [...labels].sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
    const factCol = col(key);
    const crit = (excelRow: number) => [{ factCol, criteriaExpr: `${quoteSheet(name)}!$A${excelRow}` }];
    const lastRow = labels.length + 2;
    return {
      name,
      title,
      autoFilter: false,
      columns: [
        { header: 'عنوان', key: 'label', kind: 'text', width: 32 },
        {
          header: 'تعداد پاسخ',
          key: 'respondentCount',
          kind: 'formula',
          numFmt: '#,##0',
          formula: (excelRow) => control.countIfs(FACT, first, last, crit(excelRow)),
        },
        {
          header: 'میانگین کل از ۴',
          key: 'overallAvg',
          kind: 'formula',
          numFmt: '0.00',
          formula: (excelRow) => control.averageIfs(FACT, col('rowAvg'), first, last, crit(excelRow)),
        },
        {
          header: 'پاسخ‌دهندهٔ راضی',
          key: 'satisfied',
          kind: 'formula',
          numFmt: '#,##0',
          formula: (excelRow) =>
            control.countIfs(FACT, first, last, [...crit(excelRow), { factCol: col('rowAvg'), criteriaExpr: '">=3"' }]),
        },
        {
          header: 'درصد راضی',
          key: 'satisfiedPct',
          kind: 'formula',
          numFmt: '0.0%',
          formula: (r) => `IF(B${r}=0,0,D${r}/B${r})`,
        },
        {
          header: 'پاسخ‌دهندهٔ ناراضی',
          key: 'unhappy',
          kind: 'formula',
          numFmt: '#,##0',
          formula: (excelRow) =>
            control.countIfs(FACT, first, last, [...crit(excelRow), { factCol: col('rowAvg'), criteriaExpr: '"<2"' }]),
        },
        {
          header: 'سهم از کل پاسخ‌ها',
          key: 'share',
          kind: 'formula',
          numFmt: '0.0%',
          formula: (r) => `IF(SUM($B$3:$B$${lastRow})=0,0,B${r}/SUM($B$3:$B$${lastRow}))`,
        },
        {
          header: 'رتبهٔ میانگین',
          key: 'rank',
          kind: 'formula',
          numFmt: '0',
          formula: (r) => `IF(B${r}=0,"",RANK(C${r},$C$3:$C$${lastRow},0))`,
        },
        ...catalog.map((question, index) => ({
          header: `میانگین ${question.label || question.key || index + 1}`,
          key: `q${index}`,
          kind: 'formula' as const,
          numFmt: '0.00',
          width: 22,
          formula: (excelRow: number) =>
            control.averageIfs(FACT, col(`score${index}`), first, last, [
              { factCol, criteriaExpr: `${quoteSheet(name)}!$A${excelRow}` },
            ]),
        })),
      ],
      rows: labels.map((label) => {
        const rows = matched([{ key, value: label }]);
        const satisfied = rows.filter((row) => Number(row.rowAvg) >= 3).length;
        const out: Record<string, string | number> = {
          label,
          respondentCount: rows.length,
          overallAvg: avgOf(rows, 'rowAvg'),
          satisfied,
          satisfiedPct: rows.length ? satisfied / rows.length : 0,
          unhappy: rows.filter((row) => row.rowAvg != null && Number(row.rowAvg) < 2).length,
          share: 0,
          rank: 0,
        };
        catalog.forEach((_, index) => {
          out[`q${index}`] = avgOf(rows, `score${index}`);
        });
        return out;
      }),
    };
  };

  const byClass = groupSheet('کلاس', 'میانگین به تفکیک کلاس، وصل به برگهٔ فیلتر', 'className');
  const byLocation = groupSheet('محل', 'میانگین به تفکیک محل کارآموزی، وصل به برگهٔ فیلتر', 'location');
  const groups = [
    groupSheet('استان', 'میانگین به تفکیک استان', 'province'),
    groupSheet('منطقه', 'میانگین به تفکیک منطقه', 'region'),
    groupSheet('مدرسه', 'میانگین به تفکیک مدرسه', 'school'),
    groupSheet('جنسیت', 'میانگین به تفکیک جنسیت', 'gender'),
    groupSheet('نوع مرکز', 'میانگین به تفکیک نوع مرکز', 'orgType'),
    groupSheet('محل اجرا', 'میانگین داخل و خارج هنرستان', 'scope'),
    groupSheet('زمینه فعالیت', 'میانگین به تفکیک زمینه فعالیت مرکز', 'activity'),
    groupSheet('مجوز دوره', 'میانگین به تفکیک مجوز دوره', 'permit'),
    groupSheet('ماه ثبت', 'تعداد و میانگین پاسخ به تفکیک ماه ثبت', 'month'),
    groupSheet('روز هفته', 'تعداد پاسخ به تفکیک روز هفته', 'weekday', WEEKDAY_ORDER),
  ];
  const dashboard: ProSheet = {
    name: 'داشبورد',
    title: 'نتایج نظرسنجی. مقدارهای این برگه و نمودارها با برگهٔ فیلتر دوباره حساب می‌شوند.',
    autoFilter: false,
    columns: [
      { header: 'شاخص', key: 'label', kind: 'text', width: 36 },
      {
        header: 'مقدار',
        key: 'value',
        kind: 'formula',
        formula: (excelRow) => dashboardRows[excelRow - 3]?.formula ?? '0',
      },
    ],
    rows: dashboardRows.map((row) => ({ label: row.label, value: row.value })),
    rowNumFmts: dashboardRows.map((row) => ({ value: row.numFmt })),
  };

  const sheets: ProSheet[] = [
    dashboard,
    control.filterSheet,
    ...(control.listSheet ? [control.listSheet] : []),
    questionSheet,
    optionsSheet,
    ...perQuestion.map((item) => item.sheet),
    byClass,
    byLocation,
    ...groups,
    fact,
  ].filter((sheet) => sheet.hidden || sheet.name === 'داشبورد' || sheet.name === 'فیلتر' || sheet.rows.length > 0);

  const charts = placeDashboardCharts(
    [
      {
        title: 'میانگین سؤال‌ها از ۴',
        kind: 'bar' as const,
        dataSheet: 'میانگین سوالات',
        categoryKey: 'label',
        series: [{ key: 'avg', title: 'میانگین' }],
      },
      {
        title: 'میانگین کلاس‌ها',
        kind: 'col' as const,
        dataSheet: 'کلاس',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
        maxRows: 20,
      },
      {
        title: 'میانگین محل‌ها',
        kind: 'col' as const,
        dataSheet: 'محل',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
        maxRows: 20,
      },
      {
        title: 'درصد پاسخ مطلوب و ضعیف هر سؤال',
        kind: 'bar' as const,
        dataSheet: 'میانگین سوالات',
        categoryKey: 'label',
        series: [
          { key: 'strongPct', title: 'مطلوب' },
          { key: 'weakPct', title: 'ضعیف' },
        ],
      },
      {
        title: 'روند ماهانهٔ پاسخ‌ها',
        kind: 'line' as const,
        dataSheet: 'ماه ثبت',
        categoryKey: 'label',
        series: [{ key: 'respondentCount', title: 'تعداد پاسخ' }],
      },
      {
        title: 'روند ماهانهٔ میانگین رضایت',
        kind: 'line' as const,
        dataSheet: 'ماه ثبت',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
      },
      {
        title: 'میانگین استان‌ها',
        kind: 'col' as const,
        dataSheet: 'استان',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
        maxRows: 31,
      },
      {
        title: 'تعداد پاسخ استان‌ها',
        kind: 'col' as const,
        dataSheet: 'استان',
        categoryKey: 'label',
        series: [{ key: 'respondentCount', title: 'تعداد' }, { key: 'satisfied', title: 'راضی' }],
        maxRows: 31,
      },
      {
        title: 'میانگین مناطق',
        kind: 'col' as const,
        dataSheet: 'منطقه',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
        maxRows: 30,
      },
      {
        title: 'پسران و دختران',
        kind: 'col' as const,
        dataSheet: 'جنسیت',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
      },
      {
        title: 'سهم پاسخ‌ها به تفکیک نوع مرکز',
        kind: 'pie' as const,
        dataSheet: 'نوع مرکز',
        categoryKey: 'label',
        series: [{ key: 'respondentCount', title: 'تعداد' }],
        maxRows: 8,
      },
      {
        title: 'داخل و خارج هنرستان',
        kind: 'col' as const,
        dataSheet: 'محل اجرا',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
      },
      {
        title: 'میانگین زمینه‌های فعالیت',
        kind: 'bar' as const,
        dataSheet: 'زمینه فعالیت',
        categoryKey: 'label',
        series: [{ key: 'overallAvg', title: 'میانگین' }],
        maxRows: 20,
      },
      {
        title: 'پاسخ به تفکیک روز هفته',
        kind: 'col' as const,
        dataSheet: 'روز هفته',
        categoryKey: 'label',
        series: [{ key: 'respondentCount', title: 'تعداد' }],
      },
      ...perQuestion.map((item) => ({
        title: item.title,
        kind: 'pie' as const,
        dataSheet: item.sheet.name,
        categoryKey: 'title',
        series: [{ key: 'count', title: 'تعداد' }],
        maxRows: 8,
      })),
      ...perQuestion.map((item) => ({
        title: `${item.title} — پسران و دختران`,
        kind: 'col' as const,
        dataSheet: item.sheet.name,
        categoryKey: 'title',
        series: [
          { key: 'g_پسر', title: 'پسران' },
          { key: 'g_دختر', title: 'دختران' },
        ],
        maxRows: 8,
      })),
    ].filter((chart) => sheets.some((sheet) => sheet.name === chart.dataSheet && sheet.rows.length > 0)),
  );

  await downloadProfessionalWorkbook(`survey-results-${ymd()}.xlsx`, {
    title: 'نتایج نظرسنجی کیفیت دوره',
    sheets,
    charts,
  });
}
