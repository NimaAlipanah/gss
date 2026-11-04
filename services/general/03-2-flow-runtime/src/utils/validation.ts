import {
  coerceLegacyScoringBlockIntoPrimary,
  validateFormScoringComputedScores,
} from '../form-scoring-core/index.js';
import {
  PRE_REGISTRATION_FORM_SCORING_KEYS,
  PRE_REGISTRATION_QUOTA_OPTIONS,
} from '../config/preRegistrationFormScoring.js';
import { validateFormScoringExtensionStructure } from './formScoringExtensionValidation.js';

export type ValidateFormDataOptions = {
  /** اسپک حل‌شده (معمولاً app_config ستاد؛ وگرنه seed استودیو) */
  formScoringSpecOverride?: unknown;
};

/**
 * هم‌تراز با `WIZARD_01_HIDDEN_FIELD_IDS` در FlowWizardPage (MF پیش‌ثبت‌نام):
 * فیلدهایی که در UI رندر نمی‌شوند؛ اعتبار required سرور برای آن‌ها نادیده گرفته می‌شود.
 * (`birthCertificateNo` اکنون در MF نمایش داده می‌شود.)
 */
const PREREG_WIZARD_01_MF_HIDDEN_FIELD_IDS = new Set([
  'birthProvinceName',
  'birthCityName',
  'birthDistrictName',
  'fatherMobilePhone',
  'motherMobilePhone',
]);

/** فیلدهای موبایل ایران در ویزارد پیش‌ثبت‌نام — قبل از pattern/mobile نرمال می‌شوند. */
const PREREG_IRAN_MOBILE_FIELD_IDS = new Set([
  'emergencyMobilePhone',
  'mobilePhone',
  'fatherMobilePhone',
  'motherMobilePhone',
  'guardianMobilePhone',
]);

function isValidIranMobileDigits(digits: string): boolean {
  return /^09\d{9}$/.test(digits);
}

/** الگوی ذخیره‌شده در JSON/DB گاهی `\\d` (دو بک‌اسلش) است نه `\d`. */
function normalizeStoredRegexPattern(raw: string): string {
  return String(raw ?? '')
    .replace(/\\u0024/g, '$')
    .replace(/\u0024/g, '$')
    .replace(/\\\\([dDsSwWbBnrt0-9])/g, '\\$1');
}

/** نرمال‌سازی به حداکثر ۱۱ رقم لاتین (۰۹xxxxxxxxx). */
function normalizeIranMobileDigits(raw: unknown): string {
  let d = asciiDigitsFromMixedNumericInput(String(raw ?? '')).replace(/\D/g, '');
  if (d.startsWith('98') && d.length >= 12) d = `0${d.slice(2)}`;
  else if (d.startsWith('989') && d.length === 12) d = `0${d.slice(3)}`;
  else if (d.startsWith('9') && d.length === 10) d = `0${d}`;
  return d.slice(0, 11);
}

function patternTestValueForField(fieldId: string, value: string): string {
  if (PREREG_IRAN_MOBILE_FIELD_IDS.has(fieldId)) {
    return normalizeIranMobileDigits(value);
  }
  if (
    fieldId === 'birthCertificateNo' ||
    fieldId === 'fatherBirthCertificateNo' ||
    fieldId === 'motherBirthCertificateNo'
  ) {
    return asciiDigitsFromMixedNumericInput(value);
  }
  return value;
}

/** ارقام فارسی/عربی + لاتین → فقط ارقام لاتین (برای ولیدیشن pattern شماره شناسنامه و مشابه) */
function asciiDigitsFromMixedNumericInput(raw: string): string {
  const FA = '۰۱۲۳۴۵۶۷۸۹';
  const AR = '٠١٢٣٤٥٦٧٨٩';
  let out = '';
  for (const c of raw) {
    const fi = FA.indexOf(c);
    if (fi >= 0) {
      out += String(fi);
      continue;
    }
    const ai = AR.indexOf(c);
    if (ai >= 0) {
      out += String(ai);
      continue;
    }
    if (c >= '0' && c <= '9') out += c;
  }
  return out;
}

export interface ValidationRule {
  type: string;
  value?: unknown;
  message?: string;
}

export interface FormFieldVisibleWhen {
  fieldId: string;
  equals?: string | number | boolean;
  truthy?: boolean;
}

export interface FormField {
  id: string;
  type: string;
  label: string;
  required?: boolean;
  readonly?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  /** هم‌تراز با MF ویزارد: اگر شرط برقرار نباشد فیلد در UI نیست و نباید اعتبارسنجی شود */
  visibleWhen?: FormFieldVisibleWhen;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  /** مگابایت — در فرم‌ساز؛ برای سرور به بایت تبدیل می‌شود اگر fileConstraints.maxBytes نباشد */
  maxSize?: number;
  multiple?: boolean;
  /** حداکثر تعداد فایل (هم‌تراز با فرم‌ساز) */
  maxFiles?: number;
  /** قرارداد صریح؛ اگر باشد بر maxSize/multiple اولویت دارد */
  fileConstraints?: {
    maxBytes?: number;
    maxFiles?: number;
    /** پسوندها یا mime، مثل [".pdf","image/png"] */
    accept?: string[];
  };
  validation?: {
    pattern?: string;
    min?: number;
    max?: number;
    message?: string;
    rules?: ValidationRule[];
  };
  dependencies?: Array<{
    when: Record<string, unknown>;
    then: Record<string, unknown>;
  }>;
}

export interface FormSection {
  id: string;
  fields: FormField[];
}

export interface FormSpec {
  sections: FormSection[];
  extensions?: Record<string, unknown>;
}

export interface ValidationError {
  fieldId: string;
  fieldLabel: string;
  message: string;
  rule: string;
}

function evaluateDependencies(field: FormField, formData: Record<string, unknown>): Partial<FormField> {
  if (!field.dependencies || field.dependencies.length === 0) return {};

  let result: Partial<FormField> = {};

  for (const dep of field.dependencies) {
    let conditionMet = true;

    for (const [fieldId, expectedValue] of Object.entries(dep.when)) {
      const actualValue = formData[fieldId];

      if (typeof expectedValue === 'object' && expectedValue !== null) {
        const ops = expectedValue as Record<string, unknown>;
        if ('$gt' in ops && typeof actualValue === 'number' && actualValue <= (ops.$gt as number)) {
          conditionMet = false;
          break;
        }
        if ('$gte' in ops && typeof actualValue === 'number' && actualValue < (ops.$gte as number)) {
          conditionMet = false;
          break;
        }
        if ('$lt' in ops && typeof actualValue === 'number' && actualValue >= (ops.$lt as number)) {
          conditionMet = false;
          break;
        }
        if ('$lte' in ops && typeof actualValue === 'number' && actualValue > (ops.$lte as number)) {
          conditionMet = false;
          break;
        }
        if ('$eq' in ops && actualValue !== ops.$eq) {
          conditionMet = false;
          break;
        }
        if ('$ne' in ops && actualValue === ops.$ne) {
          conditionMet = false;
          break;
        }
      } else if (actualValue !== expectedValue) {
        conditionMet = false;
        break;
      }
    }

    if (conditionMet) {
      for (const [key, value] of Object.entries(dep.then)) {
        if (typeof value === 'object' && value !== null) {
          const effects = value as Record<string, unknown>;
          if ('disabled' in effects) result.disabled = effects.disabled as boolean;
          if ('hidden' in effects) result.hidden = effects.hidden as boolean;
          if ('required' in effects) result.required = effects.required as boolean;
          if ('max' in effects) {
            const maxRef = String(effects.max);
            if (maxRef.startsWith('{{') && maxRef.endsWith('}}')) {
              const refField = maxRef.slice(2, -2).trim();
              result.max = formData[refField] as number;
            } else {
              result.max = effects.max as number;
            }
          }
          if ('min' in effects) result.min = effects.min as number;
        } else {
          (result as Record<string, unknown>)[key] = value;
        }
      }
    }
  }

  return result;
}

function effectiveMaxBytes(field: FormField): number | undefined {
  const fc = field.fileConstraints?.maxBytes;
  if (typeof fc === 'number' && Number.isFinite(fc)) return fc;
  const raw = field.maxSize;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return undefined;
  if (raw >= 64 * 1024) return Math.round(raw);
  return Math.round(raw * 1024 * 1024);
}

function effectiveMaxFiles(field: FormField): number | undefined {
  const mf = field.fileConstraints?.maxFiles ?? field.maxFiles;
  if (typeof mf === 'number' && Number.isFinite(mf) && mf > 0) return Math.floor(mf);
  if (field.multiple) return 20;
  return 1;
}

function validateFileField(field: FormField, value: unknown): ValidationError | null {
  const maxBytes = effectiveMaxBytes(field);
  const maxFiles = effectiveMaxFiles(field);

  const items: unknown[] = Array.isArray(value) ? value : value !== undefined && value !== null && value !== '' ? [value] : [];

  if (maxFiles != null && items.length > maxFiles) {
    return {
      fieldId: field.id,
      fieldLabel: field.label,
      message: `حداکثر ${maxFiles} فایل مجاز است`,
      rule: 'maxFiles',
    };
  }

  for (const item of items) {
    if (typeof item === 'object' && item !== null) {
      const rec = item as { size?: unknown; url?: unknown; fileUrl?: unknown; storageKey?: unknown };
      if (typeof rec.url === 'string' && rec.url.trim()) continue;
      if (typeof rec.fileUrl === 'string' && rec.fileUrl.trim()) continue;
      if (typeof rec.storageKey === 'string' && rec.storageKey.trim()) continue;
      if ('size' in rec) {
        const sz = Number(rec.size);
        if (Number.isFinite(sz) && maxBytes != null && sz > maxBytes) {
          return {
            fieldId: field.id,
            fieldLabel: field.label,
            message: 'حجم فایل از حد مجاز بیشتر است',
            rule: 'maxFileBytes',
          };
        }
      }
    }
  }

  return null;
}

function isFormFieldVisibleForValidation(field: FormField, formData: Record<string, unknown>): boolean {
  const cond = field.visibleWhen;
  if (!cond || !cond.fieldId) return true;
  const value = formData[cond.fieldId];
  if (cond.truthy) return Boolean(value);
  if (typeof cond.equals !== 'undefined') return value === cond.equals;
  return Boolean(value);
}

/** گام ۵ پیش‌ثبت‌نام: تلفن ثابت یا موبایل بسته به «شماره تماس منزل ندارم» */
function isPreregWizard05FieldVisibleForValidation(
  fieldId: string,
  formData: Record<string, unknown>,
): boolean | null {
  const noLandline = Boolean(formData.noHomeLandlinePhone);
  if (fieldId === 'homeLandlinePhone') return !noLandline;
  if (fieldId === 'mobilePhone') return noLandline;
  if (fieldId === 'noHomeLandlinePhone' || fieldId === 'homePlaceInquiryMobile') return false;
  return null;
}

function validateField(field: FormField, value: unknown, formData: Record<string, unknown>): ValidationError | null {
  const depEffects = evaluateDependencies(field, formData);
  const effectiveField = { ...field, ...depEffects };

  if (effectiveField.hidden || effectiveField.disabled) return null;

  /** فقط نمایشی؛ داده‌ای از کاربر جمع نمی‌شود */
  if (['info', 'note', 'action'].includes(field.type)) return null;

  const valueEmptyForFile =
    field.type === 'file' &&
    (value === undefined ||
      value === null ||
      value === '' ||
      (Array.isArray(value) && value.length === 0));

  if (
    effectiveField.required &&
    (value === undefined || value === null || value === '' || valueEmptyForFile)
  ) {
    return {
      fieldId: field.id,
      fieldLabel: field.label,
      message: `${field.label} الزامی است`,
      rule: 'required'
    };
  }

  if (value === undefined || value === null || value === '') return null;

  if (field.type === 'file') {
    const fileErr = validateFileField(field, value);
    if (fileErr) return fileErr;
    return null;
  }

  if (field.validation?.rules) {
    for (const rule of field.validation.rules) {
      const ruleValue = rule.value;
      const errorMsg = rule.message;

      switch (rule.type) {
        case 'min':
          if (typeof value === 'number' && value < (ruleValue as number)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || `حداقل مقدار ${ruleValue} است`,
              rule: 'min'
            };
          }
          break;
        case 'max':
          if (typeof value === 'number' && value > (ruleValue as number)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || `حداکثر مقدار ${ruleValue} است`,
              rule: 'max'
            };
          }
          break;
        case 'minLength':
          if (typeof value === 'string' && value.length < (ruleValue as number)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || `حداقل ${ruleValue} کاراکتر`,
              rule: 'minLength'
            };
          }
          break;
        case 'maxLength':
          if (typeof value === 'string' && value.length > (ruleValue as number)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || `حداکثر ${ruleValue} کاراکتر`,
              rule: 'maxLength'
            };
          }
          break;
        case 'pattern': {
          const patternStr =
            typeof value === 'string'
              ? value
              : PREREG_IRAN_MOBILE_FIELD_IDS.has(field.id) && (typeof value === 'number' || typeof value === 'bigint')
                ? String(value)
                : null;
          if (patternStr == null) break;
          const testStr = patternTestValueForField(field.id, patternStr);
          const patternOk = PREREG_IRAN_MOBILE_FIELD_IDS.has(field.id)
            ? isValidIranMobileDigits(testStr)
            : new RegExp(normalizeStoredRegexPattern(String(ruleValue))).test(testStr);
          if (!patternOk) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'فرمت نادرست',
              rule: 'pattern'
            };
          }
          break;
        }
        case 'email':
          if (typeof value === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'ایمیل نامعتبر است',
              rule: 'email'
            };
          }
          break;
        case 'mobile': {
          const mobileStr =
            typeof value === 'string'
              ? value
              : PREREG_IRAN_MOBILE_FIELD_IDS.has(field.id) && (typeof value === 'number' || typeof value === 'bigint')
                ? String(value)
                : null;
          if (mobileStr == null) break;
          const digits = normalizeIranMobileDigits(mobileStr);
          if (!/^09[0-9]{9}$/.test(digits)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'شماره موبایل نامعتبر است',
              rule: 'mobile'
            };
          }
          break;
        }
        case 'nationalCode':
          if (typeof value === 'string') {
            if (!/^\d{10}$/.test(value)) {
              return {
                fieldId: field.id,
                fieldLabel: field.label,
                message: errorMsg || 'کد ملی باید ۱۰ رقم باشد',
                rule: 'nationalCode'
              };
            }
            const check = parseInt(value[9]);
            let sum = 0;
            for (let i = 0; i < 9; i++) {
              sum += parseInt(value[i]) * (10 - i);
            }
            const remainder = sum % 11;
            const valid = (remainder < 2 && check === remainder) || (remainder >= 2 && check === 11 - remainder);
            if (!valid) {
              return {
                fieldId: field.id,
                fieldLabel: field.label,
                message: errorMsg || 'کد ملی نامعتبر است',
                rule: 'nationalCode'
              };
            }
          }
          break;
        case 'postalCode':
          if (typeof value === 'string' && !/^\d{10}$/.test(value)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'کد پستی باید ۱۰ رقم باشد',
              rule: 'postalCode'
            };
          }
          break;
        case 'phone':
          if (typeof value === 'string' && !/^0\d{2,3}\d{7,8}$/.test(value)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'تلفن نامعتبر است',
              rule: 'phone'
            };
          }
          break;
        case 'shebaNumber':
          if (typeof value === 'string' && !/^IR\d{24}$/.test(value)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'شماره شبا نامعتبر است',
              rule: 'shebaNumber'
            };
          }
          break;
        case 'cardNumber':
          if (typeof value === 'string') {
            if (!/^\d{16}$/.test(value)) {
              return {
                fieldId: field.id,
                fieldLabel: field.label,
                message: errorMsg || 'شماره کارت باید ۱۶ رقم باشد',
                rule: 'cardNumber'
              };
            }
            let sum = 0;
            for (let i = 0; i < 16; i++) {
              let digit = parseInt(value[i]);
              if (i % 2 === 0) {
                digit *= 2;
                if (digit > 9) digit -= 9;
              }
              sum += digit;
            }
            if (sum % 10 !== 0) {
              return {
                fieldId: field.id,
                fieldLabel: field.label,
                message: errorMsg || 'شماره کارت نامعتبر است',
                rule: 'cardNumber'
              };
            }
          }
          break;
        case 'url':
          if (typeof value === 'string' && !/^https?:\/\/.+/.test(value)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'آدرس وب نامعتبر است',
              rule: 'url'
            };
          }
          break;
        case 'economicCode':
          if (typeof value === 'string' && !/^\d{11,12}$/.test(value)) {
            return {
              fieldId: field.id,
              fieldLabel: field.label,
              message: errorMsg || 'کد اقتصادی نامعتبر است',
              rule: 'economicCode'
            };
          }
          break;
      }
    }
  }

  const patternValueStr =
    typeof value === 'string'
      ? value
      : PREREG_IRAN_MOBILE_FIELD_IDS.has(field.id) && (typeof value === 'number' || typeof value === 'bigint')
        ? String(value)
        : null;
  if (field.validation?.pattern && patternValueStr != null) {
    const testValue = patternTestValueForField(field.id, patternValueStr);
    const patternOk = PREREG_IRAN_MOBILE_FIELD_IDS.has(field.id)
      ? isValidIranMobileDigits(testValue)
      : new RegExp(normalizeStoredRegexPattern(String(field.validation.pattern))).test(testValue);
    if (!patternOk) {
      return {
        fieldId: field.id,
        fieldLabel: field.label,
        message: field.validation.message || 'فرمت نادرست',
        rule: 'pattern'
      };
    }
  }

  if (field.validation?.min !== undefined && typeof value === 'number' && value < field.validation.min) {
    return {
      fieldId: field.id,
      fieldLabel: field.label,
      message: `حداقل مقدار ${field.validation.min} است`,
      rule: 'min'
    };
  }
  if (field.validation?.max !== undefined && typeof value === 'number' && value > field.validation.max) {
    return {
      fieldId: field.id,
      fieldLabel: field.label,
      message: `حداکثر مقدار ${field.validation.max} است`,
      rule: 'max'
    };
  }

  if (effectiveField.min !== undefined && typeof value === 'number' && value < effectiveField.min) {
    return {
      fieldId: field.id,
      fieldLabel: field.label,
      message: `حداقل مقدار ${effectiveField.min} است`,
      rule: 'min'
    };
  }
  if (effectiveField.max !== undefined && typeof value === 'number' && value > effectiveField.max) {
    return {
      fieldId: field.id,
      fieldLabel: field.label,
      message: `حداکثر مقدار ${effectiveField.max} است`,
      rule: 'max'
    };
  }

  return null;
}

export function validateFormExtensions(
  formSpec: FormSpec,
  formData: Record<string, unknown>,
  options?: ValidateFormDataOptions,
): ValidationError[] {
  const errors: ValidationError[] = [];
  const ext = formSpec.extensions;
  if (!ext || typeof ext !== 'object') return errors;

  const override = options?.formScoringSpecOverride;
  const scoringSpecBlock =
    override != null &&
    typeof override === 'object' &&
    !Array.isArray(override) &&
    'schemaVersion' in (override as object) &&
    Array.isArray((override as { criteria?: unknown }).criteria)
      ? override
      : null;
  if (scoringSpecBlock != null) {
    const fd = coerceLegacyScoringBlockIntoPrimary(formData);
    const structural = validateFormScoringExtensionStructure(scoringSpecBlock, fd, {
      scoringBlock: PRE_REGISTRATION_FORM_SCORING_KEYS.scoringBlock,
      documents: PRE_REGISTRATION_FORM_SCORING_KEYS.documents,
    });
    errors.push(...structural);
    if (structural.length === 0) {
      errors.push(
        ...validateFormScoringComputedScores(scoringSpecBlock, fd, {
          keys: PRE_REGISTRATION_FORM_SCORING_KEYS,
          quotaOptions: [...PRE_REGISTRATION_QUOTA_OPTIONS],
        }).map((e) => ({
          fieldId: e.fieldId,
          fieldLabel: e.fieldLabel,
          message: e.message,
          rule: e.rule,
        })),
      );
    }
  }
  return errors;
}

const PREREG_SENJESH_POLICY_ALLOW_SKIP_FIELD = '_preregSenjeshPolicyAllowSkip';
const SENJESH_ELIGIBLE_STATUSES = new Set([
  'ELIGIBLE_NORMAL_SCHOOL',
  'ELIGIBLE_EXCEPTIONAL_SCHOOL',
  'ELIGIBLE_INCLUSIVE_SCHOOL',
]);
const SENJESH_DEFAULT_PROCEEDABLE_STATUSES = new Set(['IN_PROGRESS', 'NOT_PARTICIPATED']);
const SENJESH_MAX_PARENT_INQUIRY_ATTEMPTS = 3;
const PREREG_WIZARD_00_SENJESH_FORM_KEY = 'pre_registration.wizard_00_senjesh_entry';

function readSenjeshStatusFieldFromSpec(formSpec: FormSpec): string {
  const ext = formSpec.extensions as
    | { preregWizard?: { stepPresentation?: { senjeshInquiry?: { statusField?: string } } } }
    | undefined;
  const inquiry = ext?.preregWizard?.stepPresentation?.senjeshInquiry as
    | { statusField?: string; responseContract?: { statusField?: string; statusEnum?: unknown } }
    | undefined;
  const fromRc = inquiry?.responseContract?.statusField;
  if (typeof fromRc === 'string' && fromRc.trim()) return fromRc.trim();
  const f = inquiry?.statusField;
  return typeof f === 'string' && f.trim() ? f.trim() : 'senjeshStatus';
}

function readSenjeshProceedableStatusesFromSpec(formSpec: FormSpec): Set<string> {
  const ext = formSpec.extensions as
    | {
        preregWizard?: {
          stepPresentation?: {
            senjeshInquiry?: { responseContract?: { statusEnum?: unknown } };
          };
        };
      }
    | undefined;
  const rawEnum = ext?.preregWizard?.stepPresentation?.senjeshInquiry?.responseContract?.statusEnum;
  if (!Array.isArray(rawEnum)) return new Set(SENJESH_DEFAULT_PROCEEDABLE_STATUSES);
  const fromSpec = rawEnum
    .map((v) => String(v ?? '').trim().toUpperCase())
    .filter((v) => v.length > 0 && !SENJESH_ELIGIBLE_STATUSES.has(v));
  return fromSpec.length > 0 ? new Set(fromSpec) : new Set(SENJESH_DEFAULT_PROCEEDABLE_STATUSES);
}

/** هم‌خوان با MF و student-pre-registration/lib/wizard00SenjeshValidation.ts */
function validatePreregSenjeshSubmit(
  formKey: string | undefined,
  formData: Record<string, unknown>,
  formSpec: FormSpec,
): ValidationError[] {
  if (formKey !== PREREG_WIZARD_00_SENJESH_FORM_KEY) return [];
  const allowSkip = formData[PREREG_SENJESH_POLICY_ALLOW_SKIP_FIELD] === true;
  const statusField = readSenjeshStatusFieldFromSpec(formSpec);
  const st = String(formData[statusField] ?? '').trim().toUpperCase();
  const manualEntry =
    Boolean(formData.senjeshManualEntryActive) ||
    (Number(formData.senjeshInquiryFailedCount) || 0) >= SENJESH_MAX_PARENT_INQUIRY_ATTEMPTS;

  if (!st && !allowSkip) {
    return [
      {
        fieldId: statusField,
        fieldLabel: 'وضعیت سنجش بدو ورود',
        message:
          'وضعیت سنجش را مشخص کنید (با استعلام آنلاین یا انتخاب دستی پس از تلاش‌های ناموفق).',
        rule: 'senjesh_required',
      },
    ];
  }
  const proceedable = readSenjeshProceedableStatusesFromSpec(formSpec);
  if (
    !allowSkip &&
    !manualEntry &&
    st &&
    !SENJESH_ELIGIBLE_STATUSES.has(st) &&
    !proceedable.has(st)
  ) {
    return [
      {
        fieldId: statusField,
        fieldLabel: 'وضعیت سنجش بدو ورود',
        message:
          'برای ادامه، استعلام سنجش باید نتیجهٔ مجاز (مدارس عادی، تلفیقی یا استثنایی) باشد؛ یا پس از سه بار تلاش ناموفق، وضعیت را دستی انتخاب کنید.',
        rule: 'senjesh_ineligible',
      },
    ];
  }
  return [];
}

const PREREG_TRACKS_POLICY_SUBMIT_FIELD = '_preregTracksPolicySubmit';
const PREREG_WIZARD_02_TRACK_FORM_KEY = 'pre_registration.wizard_02_registration_track';

type TracksPolicySubmitSnapshot = {
  PUBLIC?: { enabled?: boolean; disabledMessageFa?: string };
  SHAHED?: { enabled?: boolean; disabledMessageFa?: string };
};

function parseTracksPolicySubmitSnapshot(raw: unknown): TracksPolicySubmitSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const out: TracksPolicySubmitSnapshot = {};
  for (const k of ['PUBLIC', 'SHAHED'] as const) {
    const row = o[k];
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    out[k] = {
      enabled: typeof r.enabled === 'boolean' ? r.enabled : undefined,
      disabledMessageFa:
        typeof r.disabledMessageFa === 'string' ? r.disabledMessageFa : undefined,
    };
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** هم‌خوان با MF و student-pre-registration/lib/wizard02RegistrationTrackValidation.ts */
function validatePreregRegistrationTrackSubmit(
  formKey: string | undefined,
  formData: Record<string, unknown>,
): ValidationError[] {
  if (formKey !== PREREG_WIZARD_02_TRACK_FORM_KEY) return [];
  const t = String(formData.registrationTrack ?? '').trim().toUpperCase();
  const lockedTrack = String(formData.lockedRegistrationTrack ?? '').trim().toUpperCase();
  const policy = parseTracksPolicySubmitSnapshot(formData[PREREG_TRACKS_POLICY_SUBMIT_FIELD]);

  if (!t || (t !== 'PUBLIC' && t !== 'SHAHED')) {
    return [
      {
        fieldId: 'registrationTrack',
        fieldLabel: 'مسیر پیش‌ثبت‌نام',
        message: 'لطفاً مسیر پیش‌ثبت‌نام (مدارس عادی یا شاهد) را انتخاب کنید.',
        rule: 'registration_track_required',
      },
    ];
  }

  if ((lockedTrack === 'PUBLIC' || lockedTrack === 'SHAHED') && t !== lockedTrack) {
    return [
      {
        fieldId: 'registrationTrack',
        fieldLabel: 'مسیر پیش‌ثبت‌نام',
        message:
          lockedTrack === 'SHAHED'
            ? 'برای پرونده دوم این فرزند فقط مسیر مدارس شاهد مجاز است.'
            : 'برای پرونده دوم این فرزند فقط مسیر مدارس عادی مجاز است.',
        rule: 'registration_track_locked',
      },
    ];
  }

  const senjeshSt = String(formData.senjeshStatus ?? '').trim().toUpperCase();
  if (t === 'SHAHED' && senjeshSt === 'ELIGIBLE_EXCEPTIONAL_SCHOOL') {
    return [
      {
        fieldId: 'registrationTrack',
        fieldLabel: 'مسیر پیش‌ثبت‌نام',
        message:
          'با توجه به نتیجهٔ سنجش، این نوآموز فقط مجاز به پیش‌ثبت‌نام در مدارس استثنایی است و مسیر مدارس شاهد برای او فعال نیست.',
        rule: 'registration_track_senjesh_exceptional',
      },
    ];
  }

  if (policy) {
    const row = t === 'PUBLIC' ? policy.PUBLIC : policy.SHAHED;
    if (row?.enabled === false) {
      return [
        {
          fieldId: 'registrationTrack',
          fieldLabel: 'مسیر پیش‌ثبت‌نام',
          message:
            String(row.disabledMessageFa ?? '').trim() ||
            (t === 'PUBLIC'
              ? 'مسیر مدارس عادی برای این دوره غیرفعال است.'
              : 'مسیر مدارس شاهد برای این دوره غیرفعال است.'),
          rule: 'registration_track_disabled',
        },
      ];
    }
  }

  return [];
}

export function stripPreregWizardSubmitMeta(formData: Record<string, unknown>): Record<string, unknown> {
  if (!formData || typeof formData !== 'object') return formData;
  const out = { ...formData };
  let changed = false;
  if (PREREG_SENJESH_POLICY_ALLOW_SKIP_FIELD in out) {
    delete out[PREREG_SENJESH_POLICY_ALLOW_SKIP_FIELD];
    changed = true;
  }
  if (PREREG_TRACKS_POLICY_SUBMIT_FIELD in out) {
    delete out[PREREG_TRACKS_POLICY_SUBMIT_FIELD];
    changed = true;
  }
  return changed ? out : formData;
}

/** @deprecated use stripPreregWizardSubmitMeta */
export function stripPreregSenjeshSubmitMeta(formData: Record<string, unknown>): Record<string, unknown> {
  return stripPreregWizardSubmitMeta(formData);
}

export function validateFormData(
  formSpec: FormSpec,
  formData: Record<string, unknown>,
  formKey?: string,
  options?: ValidateFormDataOptions,
): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const section of formSpec.sections) {
    for (const field of section.fields) {
      if (
        formKey === 'pre_registration.wizard_01_student_profile' &&
        PREREG_WIZARD_01_MF_HIDDEN_FIELD_IDS.has(field.id)
      ) {
        continue;
      }
      if (formKey === 'pre_registration.wizard_07_preview' && field.id === 'canContinueWithoutPayment') {
        continue;
      }
      if (formKey === 'pre_registration.wizard_05_postal_address') {
        const w5 = isPreregWizard05FieldVisibleForValidation(field.id, formData);
        if (w5 === false) continue;
        if (w5 === true) {
          const value = formData[field.id];
          const error = validateField(field, value, formData);
          if (error) errors.push(error);
          continue;
        }
      }
      if (!isFormFieldVisibleForValidation(field, formData)) continue;
      const value = formData[field.id];
      const error = validateField(field, value, formData);
      if (error) {
        errors.push(error);
      }
    }
  }

  errors.push(...validateFormExtensions(formSpec, formData, options));
  errors.push(...validatePreregSenjeshSubmit(formKey, formData, formSpec));
  errors.push(...validatePreregRegistrationTrackSubmit(formKey, formData));

  return errors;
}
