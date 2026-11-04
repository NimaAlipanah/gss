/**
 * Advanced Validation Engine for Dynamic Forms
 * Supports: built-in validators, regex patterns, custom functions, conditional validation
 */

// Built-in validation types
export type ValidationType =
  | 'required'
  | 'minLength'
  | 'maxLength'
  | 'min'
  | 'max'
  | 'pattern'
  | 'email'
  | 'phone'
  | 'mobile'
  | 'nationalCode'
  | 'postalCode'
  | 'url'
  | 'numeric'
  | 'integer'
  | 'decimal'
  | 'positive'
  | 'negative'
  | 'nonNegative'
  | 'alpha'
  | 'alphaNumeric'
  | 'persianOnly'
  | 'englishOnly'
  | 'persianAlphaNumeric'
  | 'noWhitespace'
  | 'trimmed'
  | 'creditCard'
  | 'iban'
  | 'shebaNumber'
  | 'bankCard'
  | 'date'
  | 'dateAfter'
  | 'dateBefore'
  | 'dateRange'
  | 'time'
  | 'datetime'
  | 'ip'
  | 'ipv4'
  | 'ipv6'
  | 'mac'
  | 'uuid'
  | 'json'
  | 'hexColor'
  | 'slug'
  | 'username'
  | 'password'
  | 'strongPassword'
  | 'match'
  | 'notMatch'
  | 'equalTo'
  | 'notEqualTo'
  | 'oneOf'
  | 'noneOf'
  | 'unique'
  | 'arrayMinLength'
  | 'arrayMaxLength'
  /** هر آیتم آرایه (رشته از chipList) باید عدد معتبر باشد؛ rule.value: `'integer'` | `'number'` */
  | 'arrayItemsNumber'
  | 'fileSize'
  | 'fileType'
  | 'imageMaxDimensions'
  | 'custom';

// Validation rule definition
export interface ValidationRule {
  type: ValidationType;
  value?: unknown;
  message?: string;
  // For custom validation
  validator?: (value: unknown, allValues: Record<string, unknown>) => boolean | string;
  // Conditional validation - only apply when condition is true
  applyWhen?: ConditionGroup | FieldCondition;
}

// Comparison operators for conditions
export type ComparisonOperator =
  | 'eq'        // equals
  | 'neq'       // not equals
  | 'gt'        // greater than
  | 'gte'       // greater than or equal
  | 'lt'        // less than
  | 'lte'       // less than or equal
  | 'in'        // in array
  | 'nin'       // not in array
  | 'contains'      // string/array contains
  | 'notContains'   // string/array doesn't contain
  | 'startsWith'    // string starts with
  | 'endsWith'      // string ends with
  | 'matches'       // regex match
  | 'notMatches'    // regex doesn't match
  | 'empty'         // is empty/null/undefined
  | 'notEmpty'      // is not empty
  | 'between'       // number between [min, max]
  | 'notBetween'    // number not between
  | 'lengthEq'      // string/array length equals
  | 'lengthGt'      // string/array length greater than
  | 'lengthLt'      // string/array length less than
  | 'hasKey'        // object has key
  | 'isType';       // value is type (string, number, boolean, array, object)

// Field condition for dependencies and conditional validation
export interface FieldCondition {
  field: string;
  operator: ComparisonOperator;
  value?: unknown;
}

// Group of conditions with logical operators
export interface ConditionGroup {
  operator: 'and' | 'or' | 'not';
  conditions: Array<FieldCondition | ConditionGroup>;
}

// Built-in regex patterns
export const PATTERNS = {
  // Email patterns
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  emailStrict: /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,

  // Phone patterns (Iranian)
  phone: /^0[1-9][0-9]{1,2}[0-9]{7,8}$/,  // Iranian landline: 02112345678 or 04133334444
  mobile: /^09[0-9]{9}$/,                   // Iranian mobile: 09123456789
  phoneIntl: /^\+?[1-9]\d{1,14}$/,          // International E.164 format

  // Iranian specific
  nationalCode: /^[0-9]{10}$/,
  postalCode: /^[0-9]{10}$/,
  shebaNumber: /^IR[0-9]{24}$/,
  bankCard: /^[0-9]{16}$/,
  economicCode: /^[0-9]{11,12}$/,
  registrationNumber: /^[0-9]{1,6}$/,

  // General patterns
  url: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/,
  urlWithoutProtocol: /^(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/,

  // Number patterns
  numeric: /^[0-9]+$/,
  numericPersian: /^[۰-۹0-9]+$/,
  integer: /^-?[0-9]+$/,
  decimal: /^-?[0-9]+(\.[0-9]+)?$/,
  positive: /^[1-9][0-9]*$/,
  negative: /^-[1-9][0-9]*$/,
  nonNegative: /^[0-9]+$/,

  // Text patterns
  alpha: /^[a-zA-Z\u0600-\u06FF\s]+$/,        // English + Persian letters
  alphaNumeric: /^[a-zA-Z0-9\u0600-\u06FF\s]+$/,
  persianOnly: /^[\u0600-\u06FF\s\u200C]+$/,  // Persian only with ZWNJ
  persianAlphaNumeric: /^[\u0600-\u06FF۰-۹\s\u200C]+$/,
  englishOnly: /^[a-zA-Z\s]+$/,
  noWhitespace: /^\S+$/,
  slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  username: /^[a-zA-Z][a-zA-Z0-9_-]{2,29}$/,

  // Password patterns
  password: /^.{8,}$/,                        // Min 8 chars
  strongPassword: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])[A-Za-z\d!@#$%^&*(),.?":{}|<>]{8,}$/,

  // Credit/Banking
  creditCard: /^[0-9]{16}$/,
  iban: /^[A-Z]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]?){0,16}$/,

  // Date/Time
  date: /^\d{4}[-/](0[1-9]|1[012])[-/](0[1-9]|[12][0-9]|3[01])$/,  // YYYY-MM-DD or YYYY/MM/DD
  datePersian: /^1[34][0-9]{2}[-/](0[1-9]|1[012])[-/](0[1-9]|[12][0-9]|3[01])$/,  // Persian date
  time: /^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/,
  datetime: /^\d{4}[-/](0[1-9]|1[012])[-/](0[1-9]|[12][0-9]|3[01])[\sT]([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/,

  // Network
  ip: /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/,
  ipv4: /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
  ipv6: /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/,
  mac: /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/,

  // Misc
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  hexColor: /^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/,
};

// Default error messages in Persian
export const DEFAULT_MESSAGES: Record<ValidationType, string> = {
  required: 'این فیلد الزامی است',
  minLength: 'حداقل {value} کاراکتر وارد کنید',
  maxLength: 'حداکثر {value} کاراکتر مجاز است',
  min: 'مقدار باید حداقل {value} باشد',
  max: 'مقدار باید حداکثر {value} باشد',
  pattern: 'فرمت وارد شده صحیح نیست',
  email: 'آدرس ایمیل معتبر نیست',
  phone: 'شماره تلفن ثابت معتبر نیست',
  mobile: 'شماره موبایل معتبر نیست (۰۹ + ۹ رقم)',
  nationalCode: 'کد ملی معتبر نیست',
  postalCode: 'کد پستی باید ۱۰ رقم باشد',
  url: 'آدرس URL معتبر نیست',
  numeric: 'فقط اعداد مجاز است',
  integer: 'فقط اعداد صحیح مجاز است',
  decimal: 'فقط اعداد اعشاری مجاز است',
  positive: 'مقدار باید مثبت باشد',
  negative: 'مقدار باید منفی باشد',
  nonNegative: 'مقدار نمی‌تواند منفی باشد',
  alpha: 'فقط حروف مجاز است',
  alphaNumeric: 'فقط حروف و اعداد مجاز است',
  persianOnly: 'فقط حروف فارسی مجاز است',
  englishOnly: 'فقط حروف انگلیسی مجاز است',
  persianAlphaNumeric: 'فقط حروف و اعداد فارسی مجاز است',
  noWhitespace: 'فاصله مجاز نیست',
  trimmed: 'ابتدا و انتهای متن نباید فاصله داشته باشد',
  creditCard: 'شماره کارت باید ۱۶ رقم باشد',
  iban: 'شماره IBAN معتبر نیست',
  shebaNumber: 'شماره شبا معتبر نیست (IR + ۲۴ رقم)',
  bankCard: 'شماره کارت بانکی معتبر نیست',
  date: 'تاریخ معتبر نیست',
  dateAfter: 'تاریخ باید بعد از {value} باشد',
  dateBefore: 'تاریخ باید قبل از {value} باشد',
  dateRange: 'تاریخ باید در بازه مشخص شده باشد',
  time: 'زمان معتبر نیست',
  datetime: 'تاریخ و زمان معتبر نیست',
  ip: 'آدرس IP معتبر نیست',
  ipv4: 'آدرس IPv4 معتبر نیست',
  ipv6: 'آدرس IPv6 معتبر نیست',
  mac: 'آدرس MAC معتبر نیست',
  uuid: 'UUID معتبر نیست',
  json: 'فرمت JSON معتبر نیست',
  hexColor: 'کد رنگ HEX معتبر نیست',
  slug: 'فرمت slug معتبر نیست (فقط حروف کوچک، اعداد و خط‌تیره)',
  username: 'نام کاربری باید با حرف شروع شده و ۳-۳۰ کاراکتر باشد',
  password: 'رمز عبور باید حداقل ۸ کاراکتر باشد',
  strongPassword: 'رمز عبور باید شامل حروف بزرگ، کوچک، عدد و نماد باشد',
  match: 'مقدار با فیلد {value} یکسان نیست',
  notMatch: 'مقدار نباید با فیلد {value} یکسان باشد',
  equalTo: 'مقدار باید برابر با {value} باشد',
  notEqualTo: 'مقدار نباید برابر با {value} باشد',
  oneOf: 'مقدار باید یکی از گزینه‌های مجاز باشد',
  noneOf: 'این مقدار مجاز نیست',
  unique: 'این مقدار تکراری است',
  arrayMinLength: 'حداقل {value} مورد انتخاب کنید',
  arrayMaxLength: 'حداکثر {value} مورد مجاز است',
  arrayItemsNumber: 'هر مورد باید عدد معتبر باشد',
  fileSize: 'حجم فایل بیش از {value} است',
  fileType: 'نوع فایل مجاز نیست',
  imageMaxDimensions: 'ابعاد تصویر بیش از حد مجاز است',
  custom: 'مقدار وارد شده معتبر نیست',
};

// Get nested value from object using dot notation
export function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce((current: unknown, key: string) => {
    if (current && typeof current === 'object') {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

// Check if value is empty
export function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  if (typeof value === 'object' && Object.keys(value).length === 0) return true;
  return false;
}

// Check if value is a number
export function isNumeric(value: unknown): value is number {
  if (typeof value === 'number') return !isNaN(value);
  if (typeof value === 'string') return !isNaN(parseFloat(value)) && isFinite(Number(value));
  return false;
}

// Parse numeric value
export function toNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return parseFloat(value);
  return NaN;
}

// Get length of value (string or array)
export function getLength(value: unknown): number {
  if (typeof value === 'string') return value.length;
  if (Array.isArray(value)) return value.length;
  return 0;
}

// Convert Persian/Arabic digits to English
export function convertPersianDigits(str: string): string {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  let result = str;
  for (let i = 0; i < 10; i++) {
    result = result.replace(new RegExp(persianDigits[i], 'g'), String(i));
    result = result.replace(new RegExp(arabicDigits[i], 'g'), String(i));
  }
  return result;
}

// Evaluate a single condition
export function evaluateCondition(
  condition: FieldCondition,
  values: Record<string, unknown>
): boolean {
  const fieldValue = getNestedValue(values, condition.field);

  switch (condition.operator) {
    case 'eq':
      return fieldValue === condition.value;

    case 'neq':
      return fieldValue !== condition.value;

    case 'gt':
      return isNumeric(fieldValue) && toNumber(fieldValue) > toNumber(condition.value);

    case 'gte':
      return isNumeric(fieldValue) && toNumber(fieldValue) >= toNumber(condition.value);

    case 'lt':
      return isNumeric(fieldValue) && toNumber(fieldValue) < toNumber(condition.value);

    case 'lte':
      return isNumeric(fieldValue) && toNumber(fieldValue) <= toNumber(condition.value);

    case 'in':
      if (Array.isArray(condition.value)) {
        return condition.value.includes(fieldValue);
      }
      return false;

    case 'nin':
      if (Array.isArray(condition.value)) {
        return !condition.value.includes(fieldValue);
      }
      return true;

    case 'contains':
      if (typeof fieldValue === 'string' && typeof condition.value === 'string') {
        return fieldValue.includes(condition.value);
      }
      if (Array.isArray(fieldValue)) {
        return fieldValue.includes(condition.value);
      }
      return false;

    case 'notContains':
      if (typeof fieldValue === 'string' && typeof condition.value === 'string') {
        return !fieldValue.includes(condition.value);
      }
      if (Array.isArray(fieldValue)) {
        return !fieldValue.includes(condition.value);
      }
      return true;

    case 'startsWith':
      return typeof fieldValue === 'string' && fieldValue.startsWith(condition.value as string);

    case 'endsWith':
      return typeof fieldValue === 'string' && fieldValue.endsWith(condition.value as string);

    case 'matches':
      if (typeof fieldValue === 'string' && typeof condition.value === 'string') {
        try {
          return new RegExp(condition.value).test(fieldValue);
        } catch {
          return false;
        }
      }
      return false;

    case 'notMatches':
      if (typeof fieldValue === 'string' && typeof condition.value === 'string') {
        try {
          return !new RegExp(condition.value).test(fieldValue);
        } catch {
          return true;
        }
      }
      return true;

    case 'empty':
      return isEmpty(fieldValue);

    case 'notEmpty':
      return !isEmpty(fieldValue);

    case 'between':
      if (Array.isArray(condition.value) && condition.value.length === 2 && isNumeric(fieldValue)) {
        const num = toNumber(fieldValue);
        return num >= toNumber(condition.value[0]) && num <= toNumber(condition.value[1]);
      }
      return false;

    case 'notBetween':
      if (Array.isArray(condition.value) && condition.value.length === 2 && isNumeric(fieldValue)) {
        const num = toNumber(fieldValue);
        return num < toNumber(condition.value[0]) || num > toNumber(condition.value[1]);
      }
      return true;

    case 'lengthEq':
      return getLength(fieldValue) === toNumber(condition.value);

    case 'lengthGt':
      return getLength(fieldValue) > toNumber(condition.value);

    case 'lengthLt':
      return getLength(fieldValue) < toNumber(condition.value);

    case 'hasKey':
      return typeof fieldValue === 'object' && fieldValue !== null && (condition.value as string) in fieldValue;

    case 'isType':
      switch (condition.value) {
        case 'string':
          return typeof fieldValue === 'string';
        case 'number':
          return typeof fieldValue === 'number';
        case 'boolean':
          return typeof fieldValue === 'boolean';
        case 'array':
          return Array.isArray(fieldValue);
        case 'object':
          return typeof fieldValue === 'object' && fieldValue !== null && !Array.isArray(fieldValue);
        case 'null':
          return fieldValue === null;
        case 'undefined':
          return fieldValue === undefined;
        default:
          return false;
      }

    default:
      return false;
  }
}

// Evaluate "field-operator" object format: { fieldId: { $between: [a,b] } } or { fieldId: { $gt: n } }
function evaluateFieldOperatorObject(
  opVal: Record<string, unknown>,
  fieldValue: unknown
): boolean {
  if ('$between' in opVal && Array.isArray(opVal.$between) && opVal.$between.length >= 2) {
    const num = toNumber(fieldValue);
    if (!isNumeric(fieldValue)) return false;
    return num >= toNumber(opVal.$between[0]) && num <= toNumber(opVal.$between[1]);
  }
  if ('$gt' in opVal) return isNumeric(fieldValue) && toNumber(fieldValue) > toNumber(opVal.$gt);
  if ('$gte' in opVal) return isNumeric(fieldValue) && toNumber(fieldValue) >= toNumber(opVal.$gte);
  if ('$lt' in opVal) return isNumeric(fieldValue) && toNumber(fieldValue) < toNumber(opVal.$lt);
  if ('$lte' in opVal) return isNumeric(fieldValue) && toNumber(fieldValue) <= toNumber(opVal.$lte);
  if ('$eq' in opVal) return fieldValue === opVal.$eq;
  if ('$ne' in opVal) return fieldValue !== opVal.$ne;
  if ('$in' in opVal) return Array.isArray(opVal.$in) && opVal.$in.includes(fieldValue);
  if ('$nin' in opVal) return !Array.isArray(opVal.$nin) || !opVal.$nin.includes(fieldValue);
  if ('$empty' in opVal) return isEmpty(fieldValue);
  if ('$notEmpty' in opVal) return !isEmpty(fieldValue);
  return false;
}

// Evaluate a condition group (AND/OR/NOT) or raw object format { fieldId: { $op: value } }
export function evaluateConditionGroup(
  group: ConditionGroup | FieldCondition | undefined | Record<string, unknown>,
  values: Record<string, unknown>
): boolean {
  // Handle undefined/null group - treat as "no condition" = true
  if (!group || typeof group !== 'object') {
    return true;
  }

  // If it's a single condition (has 'field' and 'operator')
  if ('field' in group && 'operator' in group) {
    return evaluateCondition(group as FieldCondition, values);
  }

  // If it's a ConditionGroup (has 'conditions' array and 'operator')
  const conditionGroup = group as ConditionGroup;
  if (
    'conditions' in conditionGroup &&
    Array.isArray(conditionGroup.conditions) &&
    conditionGroup.conditions.length > 0
  ) {
    if (conditionGroup.operator === 'not') {
      return !conditionGroup.conditions.every((c) => evaluateConditionGroup(c, values));
    }
    if (conditionGroup.operator === 'and') {
      return conditionGroup.conditions.every((c) => evaluateConditionGroup(c, values));
    }
    return conditionGroup.conditions.some((c) => evaluateConditionGroup(c, values));
  }

  // Raw "field-operator" format: { fieldId: { $between: [a,b] } } — all keys ANDed
  const entries = Object.entries(group).filter(
    ([k]) => !['operator', 'conditions'].includes(k) && !k.startsWith('$')
  );
  if (
    entries.length > 0 &&
    entries.every(([, v]) => typeof v === 'object' && v !== null && !Array.isArray(v))
  ) {
    return entries.every(([fieldId, opVal]) =>
      evaluateFieldOperatorObject(opVal as Record<string, unknown>, getNestedValue(values, fieldId))
    );
  }

  return true;
}

// Format message with value placeholder
function formatMessage(template: string, value: unknown): string {
  if (typeof value === 'object') {
    return template.replace('{value}', JSON.stringify(value));
  }
  return template.replace('{value}', String(value ?? ''));
}

// Validate Iranian national code (with checksum)
export function validateNationalCode(code: string): boolean {
  const normalizedCode = convertPersianDigits(code);
  if (!/^[0-9]{10}$/.test(normalizedCode)) return false;

  // Check for all same digits
  if (/^(\d)\1{9}$/.test(normalizedCode)) return false;

  const check = parseInt(normalizedCode[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(normalizedCode[i]) * (10 - i);
  }
  const remainder = sum % 11;
  return (remainder < 2 && check === remainder) || (remainder >= 2 && check === 11 - remainder);
}

// Validate Iranian bank card (Luhn algorithm)
export function validateBankCard(cardNumber: string): boolean {
  const normalizedCard = convertPersianDigits(cardNumber.replace(/\s/g, ''));
  if (!/^[0-9]{16}$/.test(normalizedCard)) return false;

  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let digit = parseInt(normalizedCard[i]);
    if (i % 2 === 0) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

// Validate IBAN
export function validateIBAN(iban: string): boolean {
  const normalized = iban.replace(/\s/g, '').toUpperCase();

  // Basic format check
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{4,}$/.test(normalized)) return false;

  // Move first 4 chars to end
  const rearranged = normalized.slice(4) + normalized.slice(0, 4);

  // Convert letters to numbers (A=10, B=11, etc.)
  let numericString = '';
  for (const char of rearranged) {
    if (/[A-Z]/.test(char)) {
      numericString += (char.charCodeAt(0) - 55).toString();
    } else {
      numericString += char;
    }
  }

  // Mod 97 check
  let remainder = 0;
  for (const char of numericString) {
    remainder = (remainder * 10 + parseInt(char)) % 97;
  }

  return remainder === 1;
}

// Validate Sheba number (Iranian IBAN)
export function validateShebaNumber(sheba: string): boolean {
  const normalized = sheba.replace(/\s/g, '').toUpperCase();
  if (!/^IR[0-9]{24}$/.test(normalized)) return false;
  return validateIBAN(normalized);
}

// Validate JSON string
export function isValidJSON(str: string): boolean {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}

// Validate a single rule
export function validateRule(
  rule: ValidationRule,
  value: unknown,
  allValues: Record<string, unknown>
): string | null {
  // Check conditional validation
  if (rule.applyWhen && !evaluateConditionGroup(rule.applyWhen, allValues)) {
    return null; // Skip this validation
  }

  const message = rule.message || DEFAULT_MESSAGES[rule.type];

  switch (rule.type) {
    case 'required':
      if (isEmpty(value)) {
        return message;
      }
      break;

    case 'minLength':
      if (!isEmpty(value)) {
        const len = getLength(value);
        if (len < toNumber(rule.value)) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'maxLength':
      if (!isEmpty(value)) {
        const len = getLength(value);
        if (len > toNumber(rule.value)) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'min':
      if (!isEmpty(value)) {
        const numValue = toNumber(value);
        if (!isNaN(numValue) && numValue < toNumber(rule.value)) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'max':
      if (!isEmpty(value)) {
        const numValue = toNumber(value);
        if (!isNaN(numValue) && numValue > toNumber(rule.value)) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'pattern':
      if (!isEmpty(value) && typeof value === 'string') {
        try {
          const regex = new RegExp(rule.value as string);
          if (!regex.test(value)) {
            return message;
          }
        } catch {
          return message;
        }
      }
      break;

    case 'email':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.email.test(value)) {
        return message;
      }
      break;

    case 'phone': {
      if (!isEmpty(value) && typeof value === 'string') {
        const normalizedPhone = convertPersianDigits(value);
        if (!PATTERNS.phone.test(normalizedPhone)) {
          return message;
        }
      }
      break;
    }

    case 'mobile': {
      if (!isEmpty(value) && typeof value === 'string') {
        const normalizedMobile = convertPersianDigits(value);
        if (!PATTERNS.mobile.test(normalizedMobile)) {
          return message;
        }
      }
      break;
    }

    case 'nationalCode':
      if (!isEmpty(value) && typeof value === 'string' && !validateNationalCode(value)) {
        return message;
      }
      break;

    case 'postalCode': {
      if (!isEmpty(value) && typeof value === 'string') {
        const normalizedPostal = convertPersianDigits(value);
        if (!PATTERNS.postalCode.test(normalizedPostal)) {
          return message;
        }
      }
      break;
    }

    case 'url':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.url.test(value)) {
        return message;
      }
      break;

    case 'numeric': {
      if (!isEmpty(value) && typeof value === 'string') {
        const normalized = convertPersianDigits(value);
        if (!PATTERNS.numeric.test(normalized)) {
          return message;
        }
      }
      break;
    }

    case 'integer':
      if (!isEmpty(value)) {
        const str = typeof value === 'string' ? convertPersianDigits(value) : String(value);
        if (!PATTERNS.integer.test(str)) {
          return message;
        }
      }
      break;

    case 'decimal':
      if (!isEmpty(value)) {
        const str = typeof value === 'string' ? convertPersianDigits(value) : String(value);
        if (!PATTERNS.decimal.test(str)) {
          return message;
        }
      }
      break;

    case 'positive':
      if (!isEmpty(value) && toNumber(value) <= 0) {
        return message;
      }
      break;

    case 'negative':
      if (!isEmpty(value) && toNumber(value) >= 0) {
        return message;
      }
      break;

    case 'nonNegative':
      if (!isEmpty(value) && toNumber(value) < 0) {
        return message;
      }
      break;

    case 'alpha':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.alpha.test(value)) {
        return message;
      }
      break;

    case 'alphaNumeric':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.alphaNumeric.test(value)) {
        return message;
      }
      break;

    case 'persianOnly':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.persianOnly.test(value)) {
        return message;
      }
      break;

    case 'englishOnly':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.englishOnly.test(value)) {
        return message;
      }
      break;

    case 'persianAlphaNumeric':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.persianAlphaNumeric.test(value)) {
        return message;
      }
      break;

    case 'noWhitespace':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.noWhitespace.test(value)) {
        return message;
      }
      break;

    case 'trimmed':
      if (!isEmpty(value) && typeof value === 'string' && value !== value.trim()) {
        return message;
      }
      break;

    case 'creditCard':
      if (!isEmpty(value) && typeof value === 'string') {
        const cleanCard = convertPersianDigits(value.replace(/\s/g, ''));
        if (!PATTERNS.creditCard.test(cleanCard)) {
          return message;
        }
      }
      break;

    case 'bankCard':
      if (!isEmpty(value) && typeof value === 'string' && !validateBankCard(value)) {
        return message;
      }
      break;

    case 'iban':
      if (!isEmpty(value) && typeof value === 'string' && !validateIBAN(value)) {
        return message;
      }
      break;

    case 'shebaNumber':
      if (!isEmpty(value) && typeof value === 'string' && !validateShebaNumber(value)) {
        return message;
      }
      break;

    case 'date':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.date.test(value) && !PATTERNS.datePersian.test(value)) {
        return message;
      }
      break;

    case 'dateAfter':
      if (!isEmpty(value) && typeof value === 'string' && rule.value) {
        const inputDate = new Date(value);
        const compareDate = typeof rule.value === 'string' && rule.value.startsWith('$')
          ? new Date(getNestedValue(allValues, rule.value.slice(1)) as string)
          : new Date(rule.value as string);

        if (inputDate <= compareDate) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'dateBefore':
      if (!isEmpty(value) && typeof value === 'string' && rule.value) {
        const inputDate = new Date(value);
        const compareDate = typeof rule.value === 'string' && rule.value.startsWith('$')
          ? new Date(getNestedValue(allValues, rule.value.slice(1)) as string)
          : new Date(rule.value as string);

        if (inputDate >= compareDate) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'dateRange':
      if (!isEmpty(value) && typeof value === 'string' && Array.isArray(rule.value) && rule.value.length === 2) {
        const inputDate = new Date(value);
        const minDate = new Date(rule.value[0] as string);
        const maxDate = new Date(rule.value[1] as string);

        if (inputDate < minDate || inputDate > maxDate) {
          return message;
        }
      }
      break;

    case 'time':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.time.test(value)) {
        return message;
      }
      break;

    case 'datetime':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.datetime.test(value)) {
        return message;
      }
      break;

    case 'ip':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.ip.test(value)) {
        return message;
      }
      break;

    case 'ipv4':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.ipv4.test(value)) {
        return message;
      }
      break;

    case 'ipv6':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.ipv6.test(value)) {
        return message;
      }
      break;

    case 'mac':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.mac.test(value)) {
        return message;
      }
      break;

    case 'uuid':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.uuid.test(value)) {
        return message;
      }
      break;

    case 'json':
      if (!isEmpty(value) && typeof value === 'string' && !isValidJSON(value)) {
        return message;
      }
      break;

    case 'hexColor':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.hexColor.test(value)) {
        return message;
      }
      break;

    case 'slug':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.slug.test(value)) {
        return message;
      }
      break;

    case 'username':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.username.test(value)) {
        return message;
      }
      break;

    case 'password':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.password.test(value)) {
        return message;
      }
      break;

    case 'strongPassword':
      if (!isEmpty(value) && typeof value === 'string' && !PATTERNS.strongPassword.test(value)) {
        return message;
      }
      break;

    case 'match':
      if (!isEmpty(value) && typeof rule.value === 'string') {
        const matchFieldValue = getNestedValue(allValues, rule.value);
        if (value !== matchFieldValue) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'notMatch':
      if (!isEmpty(value) && typeof rule.value === 'string') {
        const notMatchFieldValue = getNestedValue(allValues, rule.value);
        if (value === notMatchFieldValue) {
          return formatMessage(message, rule.value);
        }
      }
      break;

    case 'equalTo':
      if (!isEmpty(value) && value !== rule.value) {
        return formatMessage(message, rule.value);
      }
      break;

    case 'notEqualTo':
      if (!isEmpty(value) && value === rule.value) {
        return formatMessage(message, rule.value);
      }
      break;

    case 'oneOf':
      if (!isEmpty(value) && Array.isArray(rule.value) && !rule.value.includes(value)) {
        return message;
      }
      break;

    case 'noneOf':
      if (!isEmpty(value) && Array.isArray(rule.value) && rule.value.includes(value)) {
        return message;
      }
      break;

    case 'arrayMinLength':
      if (Array.isArray(value) && value.length < toNumber(rule.value)) {
        return formatMessage(message, rule.value);
      }
      break;

    case 'arrayMaxLength':
      if (Array.isArray(value) && value.length > toNumber(rule.value)) {
        return formatMessage(message, rule.value);
      }
      break;

    case 'arrayItemsNumber': {
      if (isEmpty(value)) break;
      if (!Array.isArray(value)) return message;
      const intOnly = rule.value === 'integer';
      for (const item of value) {
        const str = convertPersianDigits(String(item).trim());
        if (str === '') continue;
        if (intOnly) {
          if (!PATTERNS.integer.test(str)) return message;
        } else if (!Number.isFinite(Number(str.replace(/,/g, '')))) {
          return message;
        }
      }
      break;
    }

    case 'fileSize':
      if (value instanceof File && value.size > toNumber(rule.value)) {
        return formatMessage(message, `${(toNumber(rule.value) / 1024 / 1024).toFixed(1)} MB`);
      }
      break;

    case 'fileType':
      if (value instanceof File && Array.isArray(rule.value)) {
        const fileExtension = value.name.split('.').pop()?.toLowerCase();
        const allowedTypes = rule.value.map((t: string) => t.toLowerCase().replace('.', ''));
        if (!allowedTypes.includes(fileExtension || '')) {
          return message;
        }
      }
      break;

    case 'custom':
      if (rule.validator) {
        const result = rule.validator(value, allValues);
        if (typeof result === 'string') {
          return result;
        }
        if (result === false) {
          return message;
        }
      }
      break;

    case 'unique':
      // This is typically handled at the form level
      break;

    case 'imageMaxDimensions':
      // This would need async validation
      break;
  }

  return null;
}

// Validate field with multiple rules
export function validateField(
  rules: ValidationRule[],
  value: unknown,
  allValues: Record<string, unknown>
): string | null {
  for (const rule of rules) {
    const error = validateRule(rule, value, allValues);
    if (error) return error;
  }
  return null;
}

// Validate entire form
export function validateForm(
  fields: Array<{
    id: string;
    validation?: { rules: ValidationRule[] };
    required?: boolean;
    hidden?: boolean;
    dependencies?: Array<{ when: ConditionGroup | FieldCondition; then: { visible?: boolean } }>;
  }>,
  values: Record<string, unknown>
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    // Skip hidden fields
    if (field.hidden) continue;

    // Check if field is visible based on dependencies
    if (field.dependencies) {
      let isVisible = true;
      for (const dep of field.dependencies) {
        if (evaluateConditionGroup(dep.when, values) && dep.then.visible === false) {
          isVisible = false;
          break;
        }
      }
      if (!isVisible) continue;
    }

    const rules: ValidationRule[] = [];

    // Add required rule if field is required
    if (field.required) {
      rules.push({ type: 'required' });
    }

    // Add custom validation rules
    if (field.validation?.rules) {
      rules.push(...field.validation.rules);
    }

    if (rules.length > 0) {
      const error = validateField(rules, values[field.id], values);
      if (error) {
        errors[field.id] = error;
      }
    }
  }

  return errors;
}

// Helper to create validation rules easily
export const rules = {
  required: (message?: string): ValidationRule => ({ type: 'required', message }),
  minLength: (length: number, message?: string): ValidationRule => ({ type: 'minLength', value: length, message }),
  maxLength: (length: number, message?: string): ValidationRule => ({ type: 'maxLength', value: length, message }),
  min: (value: number, message?: string): ValidationRule => ({ type: 'min', value, message }),
  max: (value: number, message?: string): ValidationRule => ({ type: 'max', value, message }),
  pattern: (regex: string, message?: string): ValidationRule => ({ type: 'pattern', value: regex, message }),
  email: (message?: string): ValidationRule => ({ type: 'email', message }),
  phone: (message?: string): ValidationRule => ({ type: 'phone', message }),
  mobile: (message?: string): ValidationRule => ({ type: 'mobile', message }),
  nationalCode: (message?: string): ValidationRule => ({ type: 'nationalCode', message }),
  postalCode: (message?: string): ValidationRule => ({ type: 'postalCode', message }),
  numeric: (message?: string): ValidationRule => ({ type: 'numeric', message }),
  integer: (message?: string): ValidationRule => ({ type: 'integer', message }),
  persianOnly: (message?: string): ValidationRule => ({ type: 'persianOnly', message }),
  englishOnly: (message?: string): ValidationRule => ({ type: 'englishOnly', message }),
  url: (message?: string): ValidationRule => ({ type: 'url', message }),
  bankCard: (message?: string): ValidationRule => ({ type: 'bankCard', message }),
  shebaNumber: (message?: string): ValidationRule => ({ type: 'shebaNumber', message }),
  match: (field: string, message?: string): ValidationRule => ({ type: 'match', value: field, message }),
  oneOf: (options: unknown[], message?: string): ValidationRule => ({ type: 'oneOf', value: options, message }),
  custom: (validator: ValidationRule['validator'], message?: string): ValidationRule => ({ type: 'custom', validator, message }),
  when: (condition: ValidationRule['applyWhen'], rule: ValidationRule): ValidationRule => ({ ...rule, applyWhen: condition }),
};
