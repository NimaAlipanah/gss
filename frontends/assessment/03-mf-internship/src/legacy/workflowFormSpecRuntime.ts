import type { FlowFormSpecDocument } from '../api/flowRuntime';

export const CLASSIFICATION_FORM_KEY = 'internship.classification.form.v1';
export const STAFF_ASSIGNMENT_FORM_KEY = 'internship.staff.assignment.form.v1';
export const LOCATION_REGISTRATION_FORM_KEY = 'internship.location.registration.form.v1';
export const LOCATION_MANAGER_REVIEW_FORM_KEY = 'internship.location.manager.review.form.v1';

export const CLASSIFICATION_FORM_SPEC_READY_EVENT = 'internship:classification-form-spec-ready';
export const STAFF_ASSIGNMENT_FORM_SPEC_READY_EVENT = 'internship:staff-assignment-form-spec-ready';
export const LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT = 'internship:location-registration-form-spec-ready';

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
  maxBytes?: number;
  defaultValue?: string;
  options?: Array<{ value: string; label: string }>;
  visibleWhen?: string;
};

export type WizardSectionDef = {
  id: string;
  title: string;
  description?: string;
  fields: SpecFieldDef[];
};

export type WizardStepDef = {
  key: string;
  sectionId: string;
  title: string;
  sortOrder: number;
  visibleWhen?: string;
  formCode?: string;
};

export type ParsedWorkflowFormSpec = {
  key: string;
  name?: string;
  relatedWorkflowKey?: string;
  sections: WizardSectionDef[];
  wizardSteps: WizardStepDef[];
};

function resolveWizardExtension(ext: Record<string, unknown>): Record<string, unknown> {
  return (
    ext.internshipWizard ??
    ext.locationRegistrationWizard ??
    ext.classificationWizard ??
    ext.staffAssignmentWizard ??
    {}
  ) as Record<string, unknown>;
}

function defaultSectionIdForStepKey(key: string): string {
  const k = String(key || '').trim();
  if (!k) return '';
  if (k.startsWith('step_')) return k;
  return `step_${k}`;
}

function asField(raw: Record<string, unknown>): SpecFieldDef {
  const options = Array.isArray(raw.options)
    ? raw.options.map((o) => {
        const opt = o as Record<string, unknown>;
        return {
          value: String(opt.value ?? ''),
          label: String(opt.label ?? opt.value ?? ''),
        };
      })
    : undefined;
  const deps = Array.isArray(raw.dependencies) ? raw.dependencies : [];
  const visibleWhen =
    deps.find((d) => {
      const dep = d as Record<string, unknown>;
      const then = dep.then as Record<string, unknown> | undefined;
      return then?.visible === true && dep.when;
    }) != null
      ? undefined
      : raw.visibleWhen != null
        ? String(raw.visibleWhen)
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
    maxBytes: typeof raw.maxBytes === 'number' ? raw.maxBytes : undefined,
    defaultValue: raw.defaultValue != null ? String(raw.defaultValue) : undefined,
    options,
    visibleWhen,
  };
}

export function parseWorkflowFormSpec(doc: FlowFormSpecDocument): ParsedWorkflowFormSpec {
  const spec = doc.spec ?? {};
  const sectionsRaw = Array.isArray(spec.sections) ? spec.sections : [];
  const sections: WizardSectionDef[] = sectionsRaw.map((section) => {
    const s = section as Record<string, unknown>;
    const fields = Array.isArray(s.fields) ? s.fields : [];
    return {
      id: String(s.id ?? ''),
      title: String(s.title ?? s.id ?? ''),
      description: s.description != null ? String(s.description) : undefined,
      fields: fields
        .map((f) => asField(f as Record<string, unknown>))
        .filter((f) => f.id && f.type !== 'display' && f.type !== 'alert'),
    };
  });

  const ext = (spec.extensions ?? {}) as Record<string, unknown>;
  const wizardRoot = resolveWizardExtension(ext);
  const stepsRaw = Array.isArray(wizardRoot.wizardSteps) ? wizardRoot.wizardSteps : [];
  const wizardSteps: WizardStepDef[] = stepsRaw
    .map((step, index) => {
      const st = step as Record<string, unknown>;
      const key = String(st.key ?? st.sectionId ?? '');
      const sectionId = String(st.sectionId ?? defaultSectionIdForStepKey(key));
      return {
        key,
        sectionId,
        title: String(st.title ?? ''),
        sortOrder: Number(st.sortOrder ?? index + 1),
        visibleWhen: st.visibleWhen != null ? String(st.visibleWhen) : undefined,
        formCode: st.formCode != null ? String(st.formCode) : undefined,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const fallbackSteps = sections.map((section, index) => ({
    key: section.id.replace(/^step_/, '') || section.id,
    sectionId: section.id,
    title: section.title,
    sortOrder: index + 1,
  }));

  const wizardSectionIds = new Set(wizardSteps.map((s) => s.sectionId));
  const coversAllSections =
    wizardSteps.length > 0 &&
    sections.every((section) => wizardSectionIds.has(section.id));

  const effectiveWizardSteps =
    wizardSteps.length > 0 && coversAllSections && wizardSteps.length >= fallbackSteps.length
      ? wizardSteps
      : fallbackSteps;

  return {
    key: doc.key,
    name: doc.name,
    relatedWorkflowKey:
      spec.relatedWorkflowKey != null ? String(spec.relatedWorkflowKey) : undefined,
    sections,
    wizardSteps: effectiveWizardSteps.length ? effectiveWizardSteps : fallbackSteps,
  };
}

export function createWorkflowFormSpecApi(parsed: ParsedWorkflowFormSpec) {
  const sectionsById = new Map(parsed.sections.map((s) => [s.id, s]));
  const fieldIndex = new Map<string, { sectionId: string; field: SpecFieldDef }>();
  for (const section of parsed.sections) {
    for (const field of section.fields) {
      fieldIndex.set(field.id, { sectionId: section.id, field });
    }
  }

  function findField(sectionId: string, fieldId: string): SpecFieldDef | undefined {
    return sectionsById.get(sectionId)?.fields.find((f) => f.id === fieldId);
  }

  return {
    ready: true,
    key: parsed.key,
    name: parsed.name,
    relatedWorkflowKey: parsed.relatedWorkflowKey,
    wizardSteps: parsed.wizardSteps,
    getSection(sectionId: string): WizardSectionDef | undefined {
      return sectionsById.get(sectionId);
    },
    getSectionTitle(sectionId: string, fallback: string): string {
      return sectionsById.get(sectionId)?.title || fallback;
    },
    getSectionDescription(sectionId: string, fallback = ''): string {
      return sectionsById.get(sectionId)?.description || fallback;
    },
    getFieldLabel(sectionId: string, fieldId: string, fallback: string): string {
      return findField(sectionId, fieldId)?.label || fallback;
    },
    getFieldPlaceholder(sectionId: string, fieldId: string, fallback: string): string {
      return findField(sectionId, fieldId)?.placeholder || fallback;
    },
    getFieldHelp(sectionId: string, fieldId: string, fallback = ''): string {
      return findField(sectionId, fieldId)?.help || fallback;
    },
    isFieldRequired(sectionId: string, fieldId: string, fallback = false): boolean {
      const field = findField(sectionId, fieldId);
      return field ? field.required === true : fallback;
    },
    getFieldMinLength(sectionId: string, fieldId: string, fallback?: number): number | undefined {
      const field = findField(sectionId, fieldId);
      return field?.minLength ?? fallback;
    },
    getFieldMaxLength(sectionId: string, fieldId: string, fallback?: number): number | undefined {
      const field = findField(sectionId, fieldId);
      return field?.maxLength ?? fallback;
    },
    getFieldMaxBytes(sectionId: string, fieldId: string, fallback?: number): number | undefined {
      const field = findField(sectionId, fieldId);
      return field?.maxBytes ?? fallback;
    },
    getFieldOptions(sectionId: string, fieldId: string): Array<{ value: string; label: string }> {
      return findField(sectionId, fieldId)?.options ?? [];
    },
    getOptionLabel(sectionId: string, fieldId: string, value: string, fallback = ''): string {
      const options = this.getFieldOptions(sectionId, fieldId);
      const hit = options.find((o) => o.value === value);
      return hit?.label || fallback || value || '—';
    },
    getFieldLimitsMap(
      fallbacks: Record<string, number> = {},
    ): Record<string, number> {
      const out: Record<string, number> = { ...fallbacks };
      for (const { field } of fieldIndex.values()) {
        if (typeof field.maxLength === 'number') out[field.id] = field.maxLength;
        if (field.id === 'consentLetterFile' && typeof field.maxBytes === 'number') {
          out.consentFileBytes = field.maxBytes;
        }
      }
      if (typeof out.supervisorFirstName === 'number') out.fullNamePart = out.supervisorFirstName;
      if (typeof out.orgPhone === 'number') out.phone = out.orgPhone;
      return out;
    },
    getStepSectionId(stepIndex: number): string {
      const step = parsed.wizardSteps[stepIndex];
      return step?.sectionId || '';
    },
  };
}

export type WorkflowFormSpecApi = ReturnType<typeof createWorkflowFormSpecApi>;
