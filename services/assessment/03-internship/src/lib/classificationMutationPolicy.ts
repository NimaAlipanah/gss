/**
 * ارزیابی سیاست ویرایش/حذف کلاس‌بندی (ستاد) — fail-closed روی حالت‌های مسدود.
 * ارسال نمره به سیدا مستقل از سیاست، هر تغییری در کلاس را قفل می‌کند.
 */
import { query } from '../db/index.js';
import {
  DEFAULT_CLASSIFICATION_MUTATION,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolveClassificationMutationParams,
  type ClassificationMutationParams,
} from './internshipRuntimePolicies.js';
import {
  isOperationalClassLockedByFinalGrades,
  isOperationalClassSidaExported,
  loadClassGradeWorkflowStatus,
} from './operationalClassGradeMutationGate.js';

export const CLASSIFICATION_EDIT_DISABLED_BY_POLICY_FA =
  'ویرایش کلاس تکمیل‌شده در تنظیمات فرایند غیرفعال است.';

export const CLASSIFICATION_EDIT_BLOCKED_AFTER_GRADES_FA =
  'نمرات این کلاس تأیید نهایی شده است؛ طبق تنظیمات فرایند، ویرایش کلاس‌بندی مجاز نیست.';

export const CLASSIFICATION_EDIT_META_ONLY_AFTER_GRADES_FA =
  'نمرات این کلاس تأیید نهایی شده است؛ طبق تنظیمات فرایند فقط نام کلاس و هنرآموز قابل ویرایش است.';

export const CLASSIFICATION_EDIT_LOCKED_BY_SIDA_FA =
  'نمرات این کلاس به سیدا ارسال شده است؛ هیچ تغییری در کلاس (نام، مربی ناظر، هنرجویان) مجاز نیست.';

export const CLASSIFICATION_DELETE_DISABLED_BY_POLICY_FA =
  'حذف کلاس در تنظیمات فرایند غیرفعال است.';

export const CLASSIFICATION_DELETE_DRAFT_ONLY_FA =
  'طبق تنظیمات فرایند فقط حذف پیش‌نویس کلاس مجاز است.';

export const CLASSIFICATION_DELETE_BEFORE_GRADES_ONLY_FA =
  'نمرات این کلاس تأیید نهایی شده است؛ طبق تنظیمات فرایند حذف کلاس مجاز نیست.';

export const CLASSIFICATION_DELETE_LOCKED_BY_SIDA_FA =
  'نمرات این کلاس به سیدا ارسال شده است؛ حذف کلاس مجاز نیست.';

export type ClassificationMutationGate =
  | { ok: true }
  | { ok: false; status: 409; message: string; code: string };

export async function loadClassificationMutationPolicy(): Promise<ClassificationMutationParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolveClassificationMutationParams(
      mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data),
    );
  } catch {
    return { ...DEFAULT_CLASSIFICATION_MUTATION };
  }
}

export function evaluateClassificationSidaLock(sidaExported: boolean): ClassificationMutationGate {
  if (!sidaExported) return { ok: true };
  return {
    ok: false,
    status: 409,
    message: CLASSIFICATION_EDIT_LOCKED_BY_SIDA_FA,
    code: 'SIDA_LOCKED',
  };
}

export function evaluateClassificationCompletedEdit(input: {
  policy: ClassificationMutationParams;
  gradesFinalized: boolean;
  sidaExported: boolean;
  rosterChanged: boolean;
  metaChanged: boolean;
}): ClassificationMutationGate {
  const sidaGate = evaluateClassificationSidaLock(input.sidaExported);
  if (!sidaGate.ok) return sidaGate;
  if (!input.policy.editEnabled) {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_EDIT_DISABLED_BY_POLICY_FA,
      code: 'EDIT_DISABLED_BY_POLICY',
    };
  }
  if (!input.gradesFinalized) return { ok: true };

  const mode = input.policy.editWhenGradesFinal;
  if (mode === 'blocked') {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_EDIT_BLOCKED_AFTER_GRADES_FA,
      code: 'EDIT_BLOCKED_AFTER_GRADES',
    };
  }
  if (mode === 'meta_only' && input.rosterChanged) {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_EDIT_META_ONLY_AFTER_GRADES_FA,
      code: 'EDIT_META_ONLY_AFTER_GRADES',
    };
  }
  return { ok: true };
}

export function evaluateClassificationDelete(input: {
  policy: ClassificationMutationParams;
  isDraft: boolean;
  gradesFinalized: boolean;
  sidaExported: boolean;
}): ClassificationMutationGate {
  if (input.sidaExported) {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_DELETE_LOCKED_BY_SIDA_FA,
      code: 'SIDA_LOCKED',
    };
  }
  if (!input.policy.deleteEnabled || input.policy.deleteMode === 'never') {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_DELETE_DISABLED_BY_POLICY_FA,
      code: 'DELETE_DISABLED_BY_POLICY',
    };
  }
  if (input.policy.deleteMode === 'draft_only' && !input.isDraft) {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_DELETE_DRAFT_ONLY_FA,
      code: 'DELETE_DRAFT_ONLY',
    };
  }
  if (input.policy.deleteMode === 'before_grades_final' && input.gradesFinalized) {
    return {
      ok: false,
      status: 409,
      message: CLASSIFICATION_DELETE_BEFORE_GRADES_ONLY_FA,
      code: 'DELETE_BEFORE_GRADES_ONLY',
    };
  }
  return { ok: true };
}

export function classificationMutationUiFlags(input: {
  policy: ClassificationMutationParams;
  classificationComplete: boolean;
  isDraft: boolean;
  gradesFinalized: boolean;
  sidaExported: boolean;
}): {
  canEditClassification: boolean;
  canDeleteClassification: boolean;
  classificationMutationPolicy: ClassificationMutationParams;
} {
  const { policy, classificationComplete, isDraft, gradesFinalized, sidaExported } = input;
  let canEditClassification = false;
  if (!sidaExported) {
    if (!classificationComplete || isDraft) {
      canEditClassification = true;
    } else if (policy.editEnabled) {
      if (!gradesFinalized) canEditClassification = true;
      else canEditClassification = policy.editWhenGradesFinal !== 'blocked';
    }
  }

  const deleteGate = evaluateClassificationDelete({
    policy,
    isDraft,
    gradesFinalized,
    sidaExported,
  });

  return {
    canEditClassification,
    canDeleteClassification: deleteGate.ok,
    classificationMutationPolicy: policy,
  };
}

/** هر ذخیره روی کلاس موجود — قبل از سایر اعتبارسنجی‌ها. */
export async function assertClassificationSidaUnlocked(
  operationalClassId: string,
): Promise<ClassificationMutationGate> {
  return evaluateClassificationSidaLock(await isOperationalClassSidaExported(operationalClassId));
}

export async function assertClassificationCompletedEditAllowed(input: {
  operationalClassId: string;
  rosterChanged: boolean;
  metaChanged: boolean;
}): Promise<ClassificationMutationGate & { policy: ClassificationMutationParams; gradesFinalized: boolean }> {
  const [policy, workflowStatus, sidaExported] = await Promise.all([
    loadClassificationMutationPolicy(),
    loadClassGradeWorkflowStatus(input.operationalClassId),
    isOperationalClassSidaExported(input.operationalClassId),
  ]);
  const gradesFinalized = isOperationalClassLockedByFinalGrades(workflowStatus);
  const gate = evaluateClassificationCompletedEdit({
    policy,
    gradesFinalized,
    sidaExported,
    rosterChanged: input.rosterChanged,
    metaChanged: input.metaChanged,
  });
  return { ...gate, policy, gradesFinalized };
}

export async function assertClassificationDeleteAllowed(input: {
  operationalClassId: string;
  isDraft: boolean;
}): Promise<ClassificationMutationGate & { policy: ClassificationMutationParams; gradesFinalized: boolean }> {
  const [policy, workflowStatus, sidaExported] = await Promise.all([
    loadClassificationMutationPolicy(),
    loadClassGradeWorkflowStatus(input.operationalClassId),
    isOperationalClassSidaExported(input.operationalClassId),
  ]);
  const gradesFinalized = isOperationalClassLockedByFinalGrades(workflowStatus);
  const gate = evaluateClassificationDelete({
    policy,
    isDraft: input.isDraft,
    gradesFinalized,
    sidaExported,
  });
  return { ...gate, policy, gradesFinalized };
}
