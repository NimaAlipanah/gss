import type { Transaction } from 'sequelize';
import sequelize from '../../db/sequelize.js';
import {
  FlowInstance,
  FlowInstanceHistory,
  TaskInstance,
  type TaskInstanceStatus,
} from '../../models/index.js';
import { flowSpecRepository } from '../../repositories/index.js';
import {
  classifyCurrentNodeForStaleReturn,
  findSchoolManagerReviewNodeId,
  mergeRuntimeContextForStaleReturn,
  nodeAssignedRole,
  nodeFormKey,
  SCHOOL_MANAGER_REVIEW_FORM_KEY,
  staleReturnPolicyForInactiveInstance,
  type FlowNodeDef,
} from './parentReturnToSchoolReviewAfterStaleEditLogic.js';

export type ParentReturnToSchoolReviewAfterStaleEditInput = {
  instanceId: string;
  expectedWorkspaceId: string;
  userId?: string;
  actorRole?: string;
  reason?: string;
  formDataOverride?: Record<string, unknown> | null;
};

export type ParentReturnToSchoolReviewAfterStaleEditResult = {
  success: boolean;
  currentNode?: string;
  fromNode?: string | null;
  formDataSource?: 'override' | 'existing';
  noop?: boolean;
  error?: string;
  code?: string;
};

async function markDoneByInstanceAndNodeTx(
  instanceId: string,
  nodeId: string,
  transaction: Transaction,
): Promise<void> {
  await TaskInstance.update(
    {
      status: 'COMPLETED' as TaskInstanceStatus,
      completedAt: new Date(),
    },
    { where: { instanceId, nodeId }, transaction },
  );
}

/**
 * معکوس parent-recall: از ویزارد والد (پس از ارسال) → school_manager_review
 * تمام تغییرهای نمونه/تسک/تاریخچه در یک Sequelize transaction.
 */
export async function parentReturnToSchoolReviewAfterStaleEdit(
  input: ParentReturnToSchoolReviewAfterStaleEditInput,
): Promise<ParentReturnToSchoolReviewAfterStaleEditResult> {
  const instance = await FlowInstance.findByPk(input.instanceId);
  if (!instance) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (instance.workspaceId !== input.expectedWorkspaceId) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }

  if (
    input.formDataOverride != null &&
    (typeof input.formDataOverride !== 'object' || Array.isArray(input.formDataOverride))
  ) {
    return { success: false, error: 'formDataOverride نامعتبر است', code: 'INVALID_FORM_DATA_OVERRIDE' };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return { success: false, error: 'تعریف فلو یافت نشد', code: 'FLOW_SPEC_NOT_FOUND' };
  }

  const nodes = ((flowSpec.spec as { nodes?: Record<string, FlowNodeDef> }).nodes ??
    {}) as Record<string, FlowNodeDef | undefined>;
  const schoolReviewNodeId = findSchoolManagerReviewNodeId(nodes);
  if (!schoolReviewNodeId) {
    return {
      success: false,
      error: 'نود بررسی مدیر مدرسه در فلو یافت نشد',
      code: 'SCHOOL_REVIEW_NODE_NOT_FOUND',
    };
  }

  const fromNode = instance.currentNode ?? '';
  const kind = classifyCurrentNodeForStaleReturn({
    currentNodeId: fromNode,
    nodes,
    schoolReviewNodeId,
  });
  if (kind === 'forbidden') {
    return {
      success: false,
      error: 'پرونده در مرحلهٔ قابل بازگشت به کارتابل مدرسه نیست',
      code: 'NOT_IN_PARENT_EDIT_AFTER_SUBMIT',
    };
  }

  if (instance.status !== 'ACTIVE') {
    if (staleReturnPolicyForInactiveInstance(kind) === 'noop_success') {
      return {
        success: true,
        currentNode: schoolReviewNodeId,
        fromNode,
        formDataSource: 'existing',
        noop: true,
      };
    }
    return { success: false, error: 'فرایند فعال نیست', code: 'INSTANCE_NOT_ACTIVE' };
  }

  const atIso = new Date().toISOString();
  const prevCtx =
    instance.runtimeContext && typeof instance.runtimeContext === 'object'
      ? ({ ...(instance.runtimeContext as Record<string, unknown>) } as Record<string, unknown>)
      : {};
  const { runtimeContext, formDataSource } = mergeRuntimeContextForStaleReturn({
    prevContext: prevCtx,
    formDataOverride: input.formDataOverride,
    reason: input.reason,
    atIso,
  });

  if (kind === 'already_at_school') {
    // هم‌ترازی سبک context در همان تراکنش (بدون جابه‌جایی نود)
    await sequelize.transaction(async (transaction) => {
      await FlowInstance.update(
        { runtimeContext },
        { where: { id: instance.id }, transaction },
      );
      const schoolDef = nodes[schoolReviewNodeId];
      await TaskInstance.upsert(
        {
          instanceId: instance.id,
          nodeId: schoolReviewNodeId,
          taskKey: nodeFormKey(schoolDef) || SCHOOL_MANAGER_REVIEW_FORM_KEY,
          assignedRole: nodeAssignedRole(schoolDef) || 'SCHOOL_MANAGER',
          status: 'OPEN',
        },
        { transaction },
      );
    });
    return {
      success: true,
      currentNode: schoolReviewNodeId,
      fromNode,
      formDataSource,
      noop: true,
    };
  }

  const actorRole = String(input.actorRole || 'SYSTEM').trim() || 'SYSTEM';
  const actorId = String(input.userId || 'system:prereg-stale-return').trim();

  await sequelize.transaction(async (transaction) => {
    if (fromNode) {
      await markDoneByInstanceAndNodeTx(instance.id, fromNode, transaction);
    }

    await FlowInstance.update(
      {
        currentNode: schoolReviewNodeId,
        runtimeContext,
      },
      { where: { id: instance.id }, transaction },
    );

    await FlowInstanceHistory.create(
      {
        instanceId: instance.id,
        fromNode: fromNode || null,
        toNode: schoolReviewNodeId,
        action: 'PARENT_RETURN_SCHOOL_REVIEW_AFTER_STALE_EDIT',
        actorId,
        actorRole,
        data: {
          reason: input.reason || 'parent_editing_idle_return_to_school_inbox',
          formDataSource,
        },
      },
      { transaction },
    );

    const schoolDef = nodes[schoolReviewNodeId];
    await TaskInstance.upsert(
      {
        instanceId: instance.id,
        nodeId: schoolReviewNodeId,
        taskKey: nodeFormKey(schoolDef) || SCHOOL_MANAGER_REVIEW_FORM_KEY,
        assignedRole: nodeAssignedRole(schoolDef) || 'SCHOOL_MANAGER',
        status: 'OPEN',
      },
      { transaction },
    );
  });

  return {
    success: true,
    currentNode: schoolReviewNodeId,
    fromNode,
    formDataSource,
    noop: false,
  };
}
