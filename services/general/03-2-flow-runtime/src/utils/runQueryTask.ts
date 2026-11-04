/**
 * اجرای تسک استعلام (task.query) در رانتایم
 * - منبع داده: کوئری متنی (inline) یا API (dataSource)
 * - اعتبار خروجی: شرط‌های ساده یا اسکریپت JS
 * - نقشه خروجی: نگاشت مسیرهای داده به متغیرهای context
 */

export interface QueryDataSourceSpec {
  endpoint: string;
  method?: 'GET' | 'POST';
  params?: Record<string, unknown>;
  responsePath?: string;
}

export interface ValidityConditionSpec {
  path: string;
  op: 'eq' | 'neq' | 'exists' | 'gt' | 'lt' | 'gte' | 'lte';
  value?: string | number | boolean;
}

/** نوع خروجی تسک: فقط اعتبار (boolean)، یا مقدار از اسکریپت، یا هر دو */
export type TaskOutputType = 'validity_only' | 'value' | 'both';

export interface QueryTaskSpec {
  sourceType?: 'inline' | 'api';
  query?: string;
  dataSource?: QueryDataSourceSpec;
  validityType?: 'none' | 'conditions' | 'script';
  validityConditions?: ValidityConditionSpec[];
  validityScript?: string;
  outputMapping?: Record<string, string>;
  /** چه چیزی برگردانده شود: فقط اعتبار، مقدار از اسکریپت، یا هر دو */
  outputType?: TaskOutputType;
  /** اسکریپت محاسبهٔ خروجی: (data) => value (string | number | object | array) */
  outputScript?: string;
  /** کلید ذخیرهٔ نتیجهٔ outputScript در context */
  outputKey?: string;
  /** کلید ذخیرهٔ اعتبار (true/false) در context */
  validityOutputKey?: string;
}

export interface RunQueryTaskInput {
  spec: QueryTaskSpec;
  /** دادهٔ خام پس از fetch (اگر منبع API است؛ وگرنه برای inline می‌توان خالی گذاشت) */
  data: unknown;
  /** context فلو برای resolve کردن پارامترهای وابسته (اختیاری) */
  context?: Record<string, unknown>;
}

export interface RunQueryTaskResult {
  /** همان data ورودی (یا دادهٔ استخراج‌شده از responsePath) */
  data: unknown;
  /** آیا خروجی معتبر است (بر اساس شرط‌ها یا اسکریپت) */
  valid: boolean;
  /** متغیرهای استخراج‌شده برای merge در runtime_context */
  outputVars: Record<string, unknown>;
}

function getByPath(obj: unknown, path: string): unknown {
  if (obj == null || !path) return undefined;
  const parts = path.trim().split('.');
  let current: unknown = obj;
  for (const p of parts) {
    if (current == null) return undefined;
    current = (current as Record<string, unknown>)[p];
  }
  return current;
}

function evaluateCondition(data: unknown, cond: ValidityConditionSpec): boolean {
  const value = getByPath(data, cond.path);
  const expected = cond.value;

  switch (cond.op) {
    case 'eq':
      return value === expected;
    case 'neq':
      return value !== expected;
    case 'exists':
      return value !== undefined && value !== null && value !== '';
    case 'gt':
      return typeof value === 'number' && typeof expected === 'number' && value > expected;
    case 'gte':
      return typeof value === 'number' && typeof expected === 'number' && value >= expected;
    case 'lt':
      return typeof value === 'number' && typeof expected === 'number' && value < expected;
    case 'lte':
      return typeof value === 'number' && typeof expected === 'number' && value <= expected;
    default:
      return false;
  }
}

function evaluateValidityScript(data: unknown, script: string): boolean {
  if (!script.trim()) return true;
  try {
    const fn = new Function('data', `return (${script})(data);`);
    const result = fn(data);
    return result === true;
  } catch {
    return false;
  }
}

/** اجرای اسکریپت محاسبهٔ خروجی؛ می‌تواند string، number، object، array برگرداند */
function evaluateOutputScript(data: unknown, script: string): unknown {
  if (!script.trim()) return undefined;
  try {
    const fn = new Function('data', `return (${script})(data);`);
    return fn(data);
  } catch {
    return undefined;
  }
}

/**
 * داده و اعتبار و نقشه خروجی را بر اساس spec محاسبه می‌کند.
 * برای fetch از API باید از بیرون صدا زده شود و data را پر کنید.
 */
export function runQueryTask(input: RunQueryTaskInput): RunQueryTaskResult {
  const { spec, data: rawData } = input;
  const data = spec.dataSource?.responsePath
    ? getByPath(rawData, spec.dataSource.responsePath!)
    : rawData;

  let valid = true;
  if (spec.validityType === 'conditions' && Array.isArray(spec.validityConditions) && spec.validityConditions.length > 0) {
    valid = spec.validityConditions.every((c) => c.path && evaluateCondition(data, c));
  } else if (spec.validityType === 'script' && spec.validityScript) {
    valid = evaluateValidityScript(data, spec.validityScript);
  }

  const outputVars: Record<string, unknown> = {};
  if (spec.outputMapping && typeof spec.outputMapping === 'object') {
    for (const [varName, path] of Object.entries(spec.outputMapping)) {
      if (!varName) continue;
      const value = getByPath(data, path || varName);
      outputVars[varName] = value;
    }
  }

  const outputType = spec.outputType || 'validity_only';
  if (spec.validityOutputKey && (outputType === 'validity_only' || outputType === 'both')) {
    outputVars[spec.validityOutputKey] = valid;
  }
  if ((outputType === 'value' || outputType === 'both') && spec.outputScript && spec.outputKey) {
    const computed = evaluateOutputScript(data, spec.outputScript);
    outputVars[spec.outputKey] = computed;
  }

  return {
    data,
    valid,
    outputVars,
  };
}
