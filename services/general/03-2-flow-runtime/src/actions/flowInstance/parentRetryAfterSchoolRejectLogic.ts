/** کلید فرم گام انتخاب مدرسه — هم‌تراز اسپک پیش‌ثبت‌نام */
export const PREREG_SCHOOL_SELECTION_FORM_KEY = 'pre_registration.wizard_04_school_selection';

export const PARENT_RETRY_CLEAR_FORM_DATA_KEYS = [
  'selectedSchoolId',
  'selectedSchoolOrgPath',
  'selectedSchoolName',
  'schoolProvinceName',
  'schoolDistrictName',
  'schoolLocationType',
  'schoolRemainingCapacityNote',
  'schoolSelectionConfirmed',
  'selectedSchoolAddressLine',
  'selectedSchoolPhone',
  'schoolPrincipalName',
  'schoolLocalId',
  'selectedSchoolCapacityRemaining',
] as const;

/**
 * پس از رد مدرسه، submit-form ممکن است نمونه را COMPLETED کرده باشد.
 * برای «انتخاب مدرسه جدید» والد، این وضعیت‌ها قابل بازگشایی‌اند.
 */
export function canReopenFlowInstanceForParentSchoolRetry(status: string | null | undefined): boolean {
  const s = String(status ?? '').trim().toUpperCase();
  return s === 'ACTIVE' || s === 'COMPLETED' || s === 'CANCELLED';
}

export function mustReactivateFlowInstanceForParentSchoolRetry(
  status: string | null | undefined,
): boolean {
  const s = String(status ?? '').trim().toUpperCase();
  return s === 'COMPLETED' || s === 'CANCELLED';
}

export function findSchoolSelectionNodeId(
  nodes: Record<string, { type?: string; formKey?: string; config?: { formKey?: string } } | null | undefined>,
): string | null {
  for (const [nid, def] of Object.entries(nodes)) {
    if (!def || def.type !== 'task.form') continue;
    const fk = def.formKey ?? def.config?.formKey;
    if (fk === PREREG_SCHOOL_SELECTION_FORM_KEY) return nid;
  }
  return null;
}

export function clearSchoolSelectionFromFormData(
  formData: Record<string, unknown>,
): Record<string, unknown> {
  const fd = { ...formData };
  for (const k of PARENT_RETRY_CLEAR_FORM_DATA_KEYS) {
    delete fd[k];
  }
  return fd;
}
