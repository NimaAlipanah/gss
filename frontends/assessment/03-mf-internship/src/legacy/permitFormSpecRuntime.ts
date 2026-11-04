import type { FlowFormSpecDocument } from '../api/flowRuntime';

export const PERMIT_FORM_KEY = 'internship.permit.request.form.v1';
export const PERMIT_FORM_SPEC_READY_EVENT = 'internship:permit-form-spec-ready';

export type SpecFieldDef = {
  id: string;
  type?: string;
  label?: string;
  placeholder?: string;
  help?: string;
  required?: boolean;
  readOnly?: boolean;
  minLength?: number;
  maxLength?: number;
  rows?: number;
  options?: Array<{ value: string; label: string; branch?: string }>;
  dependsOn?: string;
  afterField?: string;
  calendar?: string;
};

type SectionIndex = {
  id: string;
  title?: string;
  fieldsById: Record<string, SpecFieldDef>;
  fieldOrder: string[];
  minItems?: number;
  maxItems?: number;
};

export type ParsedPermitFormSpec = {
  key: string;
  name?: string;
  caseSection: SectionIndex;
  permitSection: SectionIndex;
  maxItems: number;
  minItems: number;
};

const JALALI_DATE_RE = /^\d{4}\/\d{2}\/\d{2}$/;

const FALLBACK_TITLE_LIMITS = { min: 8, max: 120 };
const FALLBACK_DESCRIPTION_LIMITS = { min: 30, max: 500 };

function asFieldDef(raw: Record<string, unknown>): SpecFieldDef {
  const options = Array.isArray(raw.options)
    ? raw.options.map((o) => {
        const opt = o as Record<string, unknown>;
        return {
          value: String(opt.value ?? ''),
          label: String(opt.label ?? opt.value ?? ''),
          branch: opt.branch != null ? String(opt.branch) : undefined,
        };
      })
    : undefined;
  return {
    id: String(raw.id ?? ''),
    type: raw.type != null ? String(raw.type) : undefined,
    label: raw.label != null ? String(raw.label) : undefined,
    placeholder: raw.placeholder != null ? String(raw.placeholder) : undefined,
    help: raw.help != null ? String(raw.help) : undefined,
    required: raw.required === true,
    readOnly: raw.readOnly === true,
    minLength: typeof raw.minLength === 'number' ? raw.minLength : undefined,
    maxLength: typeof raw.maxLength === 'number' ? raw.maxLength : undefined,
    rows: typeof raw.rows === 'number' ? raw.rows : undefined,
    options,
    dependsOn: raw.dependsOn != null ? String(raw.dependsOn) : undefined,
    afterField: raw.afterField != null ? String(raw.afterField) : undefined,
    calendar: raw.calendar != null ? String(raw.calendar) : undefined,
  };
}

function indexSection(section: Record<string, unknown>): SectionIndex {
  const fields = Array.isArray(section.fields) ? section.fields : [];
  const fieldsById: Record<string, SpecFieldDef> = {};
  const fieldOrder: string[] = [];
  fields.forEach((f) => {
    const def = asFieldDef(f as Record<string, unknown>);
    if (!def.id) return;
    fieldsById[def.id] = def;
    fieldOrder.push(def.id);
  });
  return {
    id: String(section.id ?? ''),
    title: section.title != null ? String(section.title) : undefined,
    fieldsById,
    fieldOrder,
    minItems: typeof section.minItems === 'number' ? section.minItems : undefined,
    maxItems: typeof section.maxItems === 'number' ? section.maxItems : undefined,
  };
}

export function parsePermitFormSpec(doc: FlowFormSpecDocument): ParsedPermitFormSpec {
  const sections = doc.spec?.sections ?? [];
  const byId = new Map(sections.map((s) => [String(s.id ?? ''), s]));
  const caseRaw = byId.get('case') ?? { id: 'case', fields: [] };
  const permitRaw = byId.get('permitItem') ?? { id: 'permitItem', fields: [] };
  const caseSection = indexSection(caseRaw as Record<string, unknown>);
  const permitSection = indexSection(permitRaw as Record<string, unknown>);
  return {
    key: doc.key,
    name: doc.name,
    caseSection,
    permitSection,
    maxItems: permitSection.maxItems ?? 10,
    minItems: permitSection.minItems ?? 1,
  };
}

function fieldLabel(section: SectionIndex, fieldId: string, fallback: string): string {
  return section.fieldsById[fieldId]?.label || fallback;
}

function fieldPlaceholder(section: SectionIndex, fieldId: string, fallback: string): string {
  return section.fieldsById[fieldId]?.placeholder || fallback;
}

function fieldHelp(section: SectionIndex, fieldId: string, fallback = ''): string {
  return section.fieldsById[fieldId]?.help || fallback;
}

function fieldLimits(
  section: SectionIndex,
  fieldId: string,
  fallback?: { min?: number; max?: number },
): { min?: number; max?: number } {
  const f = section.fieldsById[fieldId];
  return {
    min: f?.minLength ?? fallback?.min,
    max: f?.maxLength ?? fallback?.max,
  };
}

function filterOptions(field: SpecFieldDef | undefined, values: Record<string, unknown>) {
  if (!field?.options?.length) return [];
  const dep = field.dependsOn;
  if (!dep) return field.options;
  const depVal = String(values[dep] ?? '');
  return field.options.filter((o) => !o.branch || o.branch === depVal);
}

const KNOWN_OPTION_LABELS: Record<string, Record<string, string>> = {
  periodType: {
    during_year: 'ضمن سال',
    summer: 'تابستان',
  },
  locationScope: {
    inside_school: 'داخل هنرستان',
    outside_school: 'خارج هنرستان',
  },
};

function optionLabelFromField(
  field: SpecFieldDef | undefined,
  value: string,
  fallbackLabel = '',
  fieldId = '',
): string {
  if (!value) return fallbackLabel || '—';
  const normalized = String(value);
  const hit = field?.options?.find((o) => o.value === normalized);
  if (hit?.label) return hit.label;
  if (fallbackLabel) return fallbackLabel;
  const known = KNOWN_OPTION_LABELS[fieldId]?.[normalized];
  return known || normalized;
}

function isEmpty(value: unknown): boolean {
  return value == null || String(value).trim() === '';
}

function validateJalaliDate(value: unknown, label: string): string | null {
  const v = String(value ?? '').trim();
  if (!v) return `${label} الزامی است.`;
  if (!JALALI_DATE_RE.test(v)) return `فرمت ${label} باید مانند 1404/01/01 باشد.`;
  return null;
}

export type PermitItemValidationContext = {
  descriptionRequired: boolean;
  sidaMajorsByGrade?: unknown;
  capacityLoading?: boolean;
  capacityError?: string;
};

export function createPermitFormSpecApi(parsed: ParsedPermitFormSpec) {
  const { caseSection, permitSection } = parsed;

  return {
    ready: true as const,
    key: parsed.key,
    name: parsed.name,
    maxItems: parsed.maxItems,
    minItems: parsed.minItems,

    getCaseFieldLabel(fieldId: string, fallback: string) {
      return fieldLabel(caseSection, fieldId, fallback);
    },
    getCaseFieldPlaceholder(fieldId: string, fallback: string) {
      return fieldPlaceholder(caseSection, fieldId, fallback);
    },
    getCaseFieldHelp(fieldId: string, fallback = '') {
      return fieldHelp(caseSection, fieldId, fallback);
    },
    getCaseFieldLimits(fieldId: string, fallback?: { min?: number; max?: number }) {
      return fieldLimits(caseSection, fieldId, fallback);
    },

    getPermitFieldLabel(fieldId: string, fallback: string) {
      return fieldLabel(permitSection, fieldId, fallback);
    },
    getPermitFieldPlaceholder(fieldId: string, fallback: string) {
      return fieldPlaceholder(permitSection, fieldId, fallback);
    },
    getPermitFieldHelp(fieldId: string, fallback = '') {
      return fieldHelp(permitSection, fieldId, fallback);
    },
    getPermitFieldLimits(fieldId: string, fallback?: { min?: number; max?: number }) {
      return fieldLimits(permitSection, fieldId, fallback);
    },
    getPermitFieldDef(fieldId: string): SpecFieldDef | undefined {
      return permitSection.fieldsById[fieldId];
    },

    getPermitFieldOptions(fieldId: string, values: Record<string, unknown>) {
      return filterOptions(permitSection.fieldsById[fieldId], values);
    },

    getPermitOptionLabel(fieldId: string, value: string, fallback = '') {
      return optionLabelFromField(permitSection.fieldsById[fieldId], value, fallback, fieldId);
    },

    validateCase(values: { caseTitle?: string; caseDescription?: string }) {
      const errors: Record<string, string> = {};
      const titleField = caseSection.fieldsById.caseTitle;
      const descField = caseSection.fieldsById.caseDescription;
      const title = String(values.caseTitle ?? '').trim();
      const description = String(values.caseDescription ?? '').trim();
      const titleLabel = titleField?.label || 'عنوان پرونده';
      const descLabel = descField?.label || 'توضیحات پرونده';

      if (titleField?.required !== false && !title) {
        errors.caseTitle = `${titleLabel} الزامی است.`;
      } else if (titleField?.minLength && title.length < titleField.minLength) {
        errors.caseTitle = `${titleLabel} باید حداقل ${titleField.minLength} کاراکتر باشد.`;
      } else if (titleField?.maxLength && title.length > titleField.maxLength) {
        errors.caseTitle = `${titleLabel} نباید بیشتر از ${titleField.maxLength} کاراکتر باشد.`;
      }

      if (descField?.required !== false && !description) {
        errors.caseDescription = `${descLabel} الزامی است.`;
      } else if (descField?.minLength && description.length < descField.minLength) {
        errors.caseDescription = `${descLabel} باید حداقل ${descField.minLength} کاراکتر باشد.`;
      } else if (descField?.maxLength && description.length > descField.maxLength) {
        errors.caseDescription = `${descLabel} نباید بیشتر از ${descField.maxLength} کاراکتر باشد.`;
      }

      return errors;
    },

    validatePermitItem(values: Record<string, unknown>, ctx: PermitItemValidationContext) {
      const errors: Record<string, string> = {};
      const trimmedPlanTitle = String(values.planTitle ?? '').trim();
      const trimmedDescription = String(values.description ?? '').trim();
      const totalHours = String(values.courseHours ?? '').trim();
      const planLimits = fieldLimits(permitSection, 'planTitle', FALLBACK_TITLE_LIMITS);
      const descLimits = fieldLimits(permitSection, 'description', FALLBACK_DESCRIPTION_LIMITS);

      permitSection.fieldOrder.forEach((fieldId) => {
        const field = permitSection.fieldsById[fieldId];
        if (!field || field.readOnly) return;
        if (fieldId === 'majorBranch' || fieldId === 'courseCode') return;

        const label = field.label || fieldId;
        const value = values[fieldId];

        if (field.required && fieldId !== 'description') {
          if (isEmpty(value)) {
            if (fieldId === 'periodType') errors.periodType = `${label} را انتخاب کنید.`;
            else if (fieldId === 'locationScope') errors.locationScope = `${label} را انتخاب کنید.`;
            else if (fieldId === 'grade') errors.grade = `${label} را انتخاب کنید.`;
            else if (fieldId === 'major') errors.major = `${label} را انتخاب کنید.`;
            else errors[fieldId] = `${label} الزامی است.`;
          }
        }
      });

      if (!values.periodType) errors.periodType = errors.periodType || 'شیوه اجرای دوره را انتخاب کنید.';
      if (!values.locationScope) errors.locationScope = errors.locationScope || 'محل اجرا را انتخاب کنید.';
      if (!values.academicYear) errors.academicYear = 'سال تحصیلی الزامی است.';

      if (!ctx.sidaMajorsByGrade && !ctx.capacityLoading) {
        errors.grade =
          ctx.capacityError ||
          'در سیدا برای پایه یازدهم و دوازدهم رشته‌ای دریافت نشد.';
      }
      if (!values.grade) errors.grade = errors.grade || 'پایه را انتخاب کنید.';
      if (!values.vocationalGroupKey) {
        errors.vocationalGroupKey = 'گروه حرفه‌ای و شغلی را انتخاب کنید.';
      }
      if (!values.occupationalFieldKey) {
        errors.occupationalFieldKey = 'رشته شغلی را انتخاب کنید.';
      }
      if (!values.major) errors.major = errors.major || 'رشته را انتخاب کنید.';

      if (!trimmedPlanTitle) {
        errors.planTitle = 'عنوان برنامه عملیاتی الزامی است.';
      } else if (planLimits.min && trimmedPlanTitle.length < planLimits.min) {
        errors.planTitle = `عنوان برنامه عملیاتی باید حداقل ${planLimits.min} کاراکتر باشد.`;
      } else if (planLimits.max && trimmedPlanTitle.length > planLimits.max) {
        errors.planTitle = `عنوان برنامه عملیاتی نباید بیشتر از ${planLimits.max} کاراکتر باشد.`;
      }

      if (!totalHours) {
        errors.courseHours = 'مقدار ساعت دوره از فرم استاندارد رشته باید نمایش داده شود.';
      } else if (!/^\d+$/.test(totalHours) || Number(totalHours) <= 0) {
        errors.courseHours = 'مقدار ساعت دوره باید یک عدد مثبت باشد.';
      }

      const startLabel = permitSection.fieldsById.startDate?.label || 'تاریخ شروع';
      const endLabel = permitSection.fieldsById.endDate?.label || 'تاریخ پایان';
      const startErr = validateJalaliDate(values.startDate, startLabel);
      if (startErr) errors.startDate = startErr.replace(' الزامی است.', ' الزامی است.');
      const endErr = validateJalaliDate(values.endDate, endLabel);
      if (endErr) errors.endDate = endErr;

      const startDate = String(values.startDate ?? '').trim();
      const endDate = String(values.endDate ?? '').trim();
      if (
        JALALI_DATE_RE.test(startDate) &&
        JALALI_DATE_RE.test(endDate) &&
        endDate < startDate
      ) {
        errors.endDate = 'تاریخ پایان باید بعد از تاریخ شروع باشد.';
      }

      const descriptionRequired = ctx.descriptionRequired;
      if (descriptionRequired && !trimmedDescription) {
        errors.description = 'توضیحات برنامه عملیاتی الزامی است.';
      } else if (descriptionRequired && descLimits.min && trimmedDescription.length < descLimits.min) {
        errors.description = `توضیحات برنامه عملیاتی باید حداقل ${descLimits.min} کاراکتر باشد.`;
      } else if (descLimits.max && trimmedDescription.length > descLimits.max) {
        errors.description = `توضیحات برنامه عملیاتی نباید بیشتر از ${descLimits.max} کاراکتر باشد.`;
      }

      return errors;
    },

    caseValidationMessages(values: { caseTitle?: string; caseDescription?: string }) {
      const title = String(values.caseTitle ?? '').trim();
      const description = String(values.caseDescription ?? '').trim();
      const titleLimits = fieldLimits(caseSection, 'caseTitle');
      const descLimits = fieldLimits(caseSection, 'caseDescription');
      const messages: string[] = [];
      if (!title || (titleLimits.min && title.length < titleLimits.min)) {
        messages.push(
          titleLimits.min
            ? `عنوان پرونده باید حداقل ${titleLimits.min} کاراکتر باشد`
            : 'عنوان پرونده الزامی است',
        );
      }
      if (!description || (descLimits.min && description.length < descLimits.min)) {
        messages.push(
          descLimits.min
            ? `توضیحات پرونده باید حداقل ${descLimits.min} کاراکتر باشد`
            : 'توضیحات پرونده الزامی است',
        );
      }
      return messages;
    },
  };
}

export type PermitFormSpecApi = ReturnType<typeof createPermitFormSpecApi>;
