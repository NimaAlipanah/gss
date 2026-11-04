export const SCHOOL_MANAGER_REVIEW_FORM_KEY = 'pre_registration.school_manager_review';

/** formKeyهای ویزارد والد که بعد از recall/ویرایش ممکن است رویشان بمانیم */
export const PARENT_WIZARD_FORM_KEYS_AFTER_SUBMIT = new Set([
  'pre_registration.wizard_01_student_profile',
  'pre_registration.wizard_02_registration_track',
  'pre_registration.wizard_03_insurance_books',
  'pre_registration.wizard_04_school_selection',
  'pre_registration.wizard_04b_shahed_scoring',
  'pre_registration.wizard_05_postal_address',
  'pre_registration.wizard_06_supplementary',
  'pre_registration.wizard_07_preview',
  'pre_registration.wizard_08_shahed_ethical_charter',
  'pre_registration.grade_10_parent_guide',
]);

export type FlowNodeDef = {
  type?: string;
  formKey?: string;
  assignedRole?: string;
  config?: { formKey?: string; assignedRole?: string };
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function nodeFormKey(def: FlowNodeDef | null | undefined): string {
  if (!def) return '';
  return str(def.formKey ?? def.config?.formKey);
}

export function nodeAssignedRole(def: FlowNodeDef | null | undefined): string {
  if (!def) return '';
  return str(def.assignedRole ?? def.config?.assignedRole);
}

export function findSchoolManagerReviewNodeId(
  nodes: Record<string, FlowNodeDef | undefined>,
): string | null {
  for (const [nid, def] of Object.entries(nodes)) {
    if (!def || def.type !== 'task.form') continue;
    if (nodeFormKey(def) !== SCHOOL_MANAGER_REVIEW_FORM_KEY) continue;
    const role = nodeAssignedRole(def);
    if (role && role !== 'SCHOOL_MANAGER') continue;
    return nid;
  }
  return null;
}

export function isParentWizardFormKeyAfterSubmit(formKey: string): boolean {
  const fk = str(formKey);
  if (!fk) return false;
  if (PARENT_WIZARD_FORM_KEYS_AFTER_SUBMIT.has(fk)) return true;
  return fk.startsWith('pre_registration.wizard_');
}

/**
 * آیا نود فعلی برای «بازگشت به کارتابل مدرسه پس از ویرایش والد» مجاز است؟
 * - قبلاً روی school_manager_review → idempotent
 * - روی ویزارد والد → مجاز
 */
/**
 * سیاست جاب برای وضعیت غیرفعال فلو:
 * - already_at_school + CANCELLED/COMPLETED → noop موفق (reactive نکن)
 * - parent_wizard + غیرفعال → fail INSTANCE_NOT_ACTIVE (دست نزن)
 */
export function staleReturnPolicyForInactiveInstance(kind: 'already_at_school' | 'parent_wizard' | 'forbidden'):
  | 'noop_success'
  | 'fail_not_active' {
  if (kind === 'already_at_school') return 'noop_success';
  return 'fail_not_active';
}

export function classifyCurrentNodeForStaleReturn(opts: {
  currentNodeId: string;
  nodes: Record<string, FlowNodeDef | undefined>;
  schoolReviewNodeId: string;
}): 'already_at_school' | 'parent_wizard' | 'forbidden' {
  const curId = str(opts.currentNodeId);
  if (!curId) return 'forbidden';
  if (curId === opts.schoolReviewNodeId) return 'already_at_school';

  const def = opts.nodes[curId];
  if (!def || def.type !== 'task.form') return 'forbidden';

  const fk = nodeFormKey(def);
  if (fk === SCHOOL_MANAGER_REVIEW_FORM_KEY) return 'already_at_school';
  if (isParentWizardFormKeyAfterSubmit(fk)) return 'parent_wizard';

  const role = nodeAssignedRole(def);
  if (role === 'PARENT' && fk.startsWith('pre_registration.')) return 'parent_wizard';

  return 'forbidden';
}

export function mergeRuntimeContextForStaleReturn(opts: {
  prevContext: Record<string, unknown>;
  formDataOverride?: Record<string, unknown> | null;
  reason?: string | null;
  atIso: string;
}): { runtimeContext: Record<string, unknown>; formDataSource: 'override' | 'existing' } {
  const prevFd =
    opts.prevContext.formData &&
    typeof opts.prevContext.formData === 'object' &&
    !Array.isArray(opts.prevContext.formData)
      ? (opts.prevContext.formData as Record<string, unknown>)
      : {};

  const hasOverride =
    opts.formDataOverride &&
    typeof opts.formDataOverride === 'object' &&
    !Array.isArray(opts.formDataOverride);

  const formData = hasOverride ? { ...opts.formDataOverride } : { ...prevFd };
  const formDataSource: 'override' | 'existing' = hasOverride ? 'override' : 'existing';

  return {
    formDataSource,
    runtimeContext: {
      ...opts.prevContext,
      formData,
      parentReturnToSchoolReviewAfterStaleEditAt: opts.atIso,
      parentReturnToSchoolReviewReason: str(opts.reason) || 'parent_editing_idle_return_to_school_inbox',
    },
  };
}
