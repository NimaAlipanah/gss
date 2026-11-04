import {
  flowInstanceRepository,
  flowSpecRepository,
  flowInstanceHistoryRepository,
  taskInstanceRepository,
  formSpecRepository,
} from '../../repositories/index.js';
import { FlowInstance } from '../../models/index.js';
import { stripPreregWizardSubmitMeta, validateFormData, ValidationError } from '../../utils/validation.js';
import { normalizeFormScoringStateForSpec } from '../../form-scoring-core/extensionBlock.js';
import { filterFormScoringSpecForTargetGrade } from '../../form-scoring-core/shahedLegacyGradeVisibility.js';
import { syncShahedComputedScoreFields } from '../../form-scoring-core/serverValidation.js';
import type { FormScoringSpecExtension } from '../../form-scoring-core/types.js';
import { resolveTargetGradeFromPreregFormData } from '../../form-scoring-core/preregFormGrade.js';
import {
  PRE_REGISTRATION_FORM_SCORING_KEYS,
  PRE_REGISTRATION_QUOTA_OPTIONS,
} from '../../config/preRegistrationFormScoring.js';
import {
  PREREG_SHAHED_SCORING_FORM_KEY,
  resolveEffectivePreregShahedScoringSpec,
} from '../../utils/resolveEffectivePreregShahedScoringSpec.js';
import { resolveRouterNextNode, type RouterNodeDef } from '../../utils/routerEvaluation.js';
import { ensureOpenFormTask } from '../../utils/ensureOpenFormTask.js';
import { pumpThroughPassThroughNodes } from '../../utils/pumpThroughPassThroughNodes.js';

export interface SubmitFormInput {
  instanceId: string;
  /** جداسازی چند-ورک‌اسپیس؛ اگر با نمونه هم‌خوان نباشد گویی نمونه وجود ندارد */
  expectedWorkspaceId: string;
  formData?: Record<string, unknown>;
  decision?: string;
  userId?: string;
  userRole?: string;
  comment?: string;
  skipValidation?: boolean;
}

export interface SubmitFormResult {
  instance: FlowInstance | null;
  previousNode: string;
  currentNode: string;
  status: string;
  decision?: string;
  success: boolean;
  error?: string;
  code?: string;
  validationErrors?: ValidationError[];
}

interface FlowNodeDef {
  type: string;
  next?: string;
  branches?: Array<{ condition?: string; target: string; decision?: string }>;
  formKey?: string;
  assignedRole?: string;
  config?: { formKey?: string; formVersion?: number; assignedRole?: string };
}

interface FlowDef {
  nodes: Record<string, FlowNodeDef>;
}

export async function submitForm(input: SubmitFormInput): Promise<SubmitFormResult> {
  const {
    instanceId,
    expectedWorkspaceId,
    formData,
    decision,
    userId,
    userRole,
    comment,
    skipValidation,
  } = input;

  const instance = await flowInstanceRepository.findById(instanceId);
  if (!instance) {
    return {
      instance: null,
      previousNode: '',
      currentNode: '',
      status: '',
      success: false,
      error: 'فرایند یافت نشد',
      code: 'INSTANCE_NOT_FOUND',
    };
  }

  if (instance.workspaceId !== expectedWorkspaceId) {
    return {
      instance: null,
      previousNode: '',
      currentNode: '',
      status: '',
      success: false,
      error: 'فرایند یافت نشد',
      code: 'INSTANCE_NOT_FOUND',
    };
  }

  if (instance.status !== 'ACTIVE') {
    return {
      instance: null,
      previousNode: instance.currentNode,
      currentNode: instance.currentNode,
      status: instance.status,
      success: false,
      error: 'فرایند فعال نیست',
      code: 'INSTANCE_NOT_ACTIVE',
    };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return {
      instance: null,
      previousNode: instance.currentNode,
      currentNode: instance.currentNode,
      status: instance.status,
      success: false,
      error: 'تعریف فلو یافت نشد',
      code: 'FLOW_SPEC_NOT_FOUND',
    };
  }

  const flowDef = flowSpec.spec as FlowDef;
  const currentNodeDef = flowDef.nodes[instance.currentNode];

  if (!currentNodeDef) {
    return {
      instance: null,
      previousNode: instance.currentNode,
      currentNode: instance.currentNode,
      status: instance.status,
      success: false,
      error: 'نود فعلی تعریف نشده است',
      code: 'NODE_NOT_FOUND',
    };
  }

  const submitFormKey = currentNodeDef.formKey ?? currentNodeDef.config?.formKey;
  const submitFormVersion = currentNodeDef.config?.formVersion;
  let incomingFormData =
    formData && typeof formData === 'object'
      ? (stripPreregWizardSubmitMeta(formData) as Record<string, unknown>)
      : formData;

  if (submitFormKey && incomingFormData && !skipValidation) {
    const formSpec = submitFormVersion != null
      ? await formSpecRepository.findByKeyAndVersion(
          instance.workspaceId,
          submitFormKey,
          submitFormVersion,
        )
      : await formSpecRepository.findLatestPublished(instance.workspaceId, submitFormKey);
    if (formSpec) {
      let validateOptions: { formScoringSpecOverride?: unknown } | undefined;
      if (submitFormKey === PREREG_SHAHED_SCORING_FORM_KEY && incomingFormData) {
        const specBody = formSpec.spec as { extensions?: unknown };
        const resolved = await resolveEffectivePreregShahedScoringSpec({
          formSpecExtensions: specBody?.extensions,
          flowKey: instance.flowKey,
          formScoringSpecCacheKey: {
            workspaceId: instance.workspaceId,
            formKey: submitFormKey,
            flowKey: instance.flowKey,
            version: submitFormVersion ?? 'latest',
          },
        });
        if (resolved && typeof resolved === 'object' && !Array.isArray(resolved)) {
          const baseSpec = resolved as FormScoringSpecExtension;
          const grade = resolveTargetGradeFromPreregFormData(incomingFormData);
          const specForWizard = filterFormScoringSpecForTargetGrade(baseSpec, grade);
          incomingFormData = normalizeFormScoringStateForSpec(
            incomingFormData,
            {
              schemaVersion: specForWizard.schemaVersion,
              criteria: [...specForWizard.criteria],
            },
          ) as Record<string, unknown>;
          incomingFormData = syncShahedComputedScoreFields(
            incomingFormData,
            specForWizard,
            PRE_REGISTRATION_FORM_SCORING_KEYS,
            [...PRE_REGISTRATION_QUOTA_OPTIONS],
          ) as Record<string, unknown>;
          validateOptions = { formScoringSpecOverride: specForWizard };
        }
      }
      const validationErrors = validateFormData(
        formSpec.spec as any,
        incomingFormData,
        formSpec.key,
        validateOptions,
      );
      if (validationErrors.length > 0) {
        return {
          instance: null,
          previousNode: instance.currentNode,
          currentNode: instance.currentNode,
          status: instance.status,
          success: false,
          error: 'خطا در اعتبارسنجی فرم',
          code: 'VALIDATION_ERROR',
          validationErrors,
        };
      }
    }
  }

  const effectiveDecision =
    decision ||
    (typeof incomingFormData?.decision === 'string' ? incomingFormData.decision : undefined);

  const currentContext = (instance.runtimeContext || {}) as Record<string, any>;
  const updatedContext: Record<string, any> = {
    ...currentContext,
    formData: {
      ...(currentContext.formData || {}),
      ...incomingFormData,
    },
    lastSubmission: {
      nodeId: instance.currentNode,
      userId,
      userRole,
      decision: effectiveDecision,
      comment,
      submittedAt: new Date().toISOString(),
    },
  };

  let nextNode: string | null = null;

  if (currentNodeDef.branches && effectiveDecision) {
    const branch = currentNodeDef.branches.find(
      (b) => b.decision === effectiveDecision || b.condition === effectiveDecision,
    );
    if (branch) {
      nextNode = branch.target;
    }
  }

  if (!nextNode && currentNodeDef.next) {
    nextNode = currentNodeDef.next;
  }

  if (!nextNode) {
    return {
      instance: null,
      previousNode: instance.currentNode,
      currentNode: instance.currentNode,
      status: instance.status,
      success: false,
      error: 'مسیر بعدی تعریف نشده است (شاخه یا decision نامعتبر)',
      code: 'NO_NEXT',
    };
  }

  if (currentNodeDef.type === 'task.form') {
    await taskInstanceRepository.markDoneByInstanceAndNode(instanceId, instance.currentNode);
  }

  let cursor: string | null = nextNode;
  while (cursor) {
    const nodeDef = flowDef.nodes[cursor];
    if (!nodeDef) {
      return {
        instance: null,
        previousNode: instance.currentNode,
        currentNode: instance.currentNode,
        status: instance.status,
        success: false,
        error: 'نود بعدی در فلو تعریف نشده است',
        code: 'NODE_NOT_FOUND',
      };
    }
    if (nodeDef.type !== 'task.router') {
      nextNode = cursor;
      break;
    }
    const after = resolveRouterNextNode(nodeDef as unknown as RouterNodeDef, updatedContext);
    if (!after) {
      return {
        instance: null,
        previousNode: instance.currentNode,
        currentNode: instance.currentNode,
        status: instance.status,
        success: false,
        error: 'مسیر بعدی از روی شرایط (router) تعیین نشد',
        code: 'ROUTER_NO_MATCH',
      };
    }
    cursor = after;
  }

  const finalNext = nextNode!;
  const finalDef = flowDef.nodes[finalNext];

  if (
    instance.currentNode === 'school_fill_request' &&
    (finalNext === 'district_education_review' || finalNext === 'district_participation_review')
  ) {
    updatedContext.schoolSubmittedOnce = true;
  }
  if (effectiveDecision === 'RETURN' && finalNext === 'school_fill_request') {
    updatedContext.returnedToSchool = true;
  }

  let newStatus = 'ACTIVE';
  if (finalDef && finalDef.type === 'task.end') {
    newStatus = 'COMPLETED';
  }

  await flowInstanceRepository.update(instance.id, {
    currentNode: finalNext,
    runtimeContext: updatedContext,
    status: newStatus as any,
  });

  await flowInstanceHistoryRepository.create({
    instanceId,
    fromNode: instance.currentNode,
    toNode: finalNext,
    action: effectiveDecision || 'SUBMIT',
    actorId: userId || 'system',
    actorRole: userRole || 'system',
    data: { formData, comment },
  });

  if (newStatus === 'ACTIVE' && finalDef) {
    await ensureOpenFormTask(instanceId, finalNext, finalDef);
  }

  let landedNode = finalNext;
  let landedStatus = newStatus;

  if (newStatus === 'ACTIVE') {
    const pumped = await pumpThroughPassThroughNodes({
      instanceId,
      expectedWorkspaceId,
      flowNodes: flowDef.nodes,
      actorUserId: userId,
      actorRole: userRole,
    });
    if (pumped.currentNode) {
      landedNode = pumped.currentNode;
      landedStatus = pumped.status || landedStatus;
    }
  }

  const updatedInstance = await flowInstanceRepository.findById(instanceId);

  return {
    instance: updatedInstance,
    previousNode: instance.currentNode,
    currentNode: landedNode,
    status: landedStatus,
    decision: effectiveDecision,
    success: true,
  };
}
