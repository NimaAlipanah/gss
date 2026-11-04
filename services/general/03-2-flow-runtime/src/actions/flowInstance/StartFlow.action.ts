import {
  flowSpecRepository,
  flowInstanceRepository,
  flowInstanceHistoryRepository,
  taskInstanceRepository,
} from '../../repositories/index.js';
import { FlowInstance } from '../../models/index.js';
import { runQueryTaskFromNodeConfig } from '../../utils/runQueryTaskFromNodeConfig.js';

export interface StartFlowInput {
  workspaceId: string;
  flowKey: string;
  subjectType: string;
  subjectId: string;
  orgId?: string;
  regionId?: string;
  districtId?: string;
  initialData?: Record<string, unknown>;
  userId?: string;
  userRole?: string;
  /** برای نود period_check: تابع اختیاری بررسی دوره (در غیر این صورت true) */
  periodCheck?: (periodKey: string) => Promise<boolean> | boolean;
}

export interface StartFlowResult {
  instance: FlowInstance | null;
  success: boolean;
  error?: string;
  code?: string;
  existingInstanceId?: string;
}

interface FlowNode {
  type: string;
  next?: string;
  formKey?: string;
  assignedRole?: string;
  config?: Record<string, unknown>;
}

interface FlowDef {
  nodes: Record<string, FlowNode>;
  startNode?: string;
}

export async function startFlow(input: StartFlowInput): Promise<StartFlowResult> {
  const {
    workspaceId,
    flowKey,
    subjectType,
    subjectId,
    orgId,
    regionId,
    districtId,
    initialData,
    userId,
    userRole,
    periodCheck,
  } = input;

  if (!subjectType || !subjectId) {
    return {
      instance: null,
      success: false,
      error: 'subjectType و subjectId الزامی هستند',
      code: 'MISSING_SUBJECT',
    };
  }

  const flowSpec = await flowSpecRepository.findLatestPublished(workspaceId, flowKey);
  if (!flowSpec) {
    return {
      instance: null,
      success: false,
      error: 'فلو یافت نشد یا منتشر نشده است',
      code: 'FLOW_NOT_FOUND',
    };
  }

  const existingInstance = await flowInstanceRepository.findActiveBySubject(
    subjectType,
    subjectId,
    flowKey,
    workspaceId,
  );
  if (existingInstance) {
    return {
      instance: null,
      success: false,
      error: 'یک فرایند فعال برای این موضوع وجود دارد',
      code: 'INSTANCE_EXISTS',
      existingInstanceId: existingInstance.id,
    };
  }

  const flowDef = flowSpec.spec as FlowDef;
  const startNodeKey = flowDef.startNode ||
    Object.keys(flowDef.nodes).find(k => flowDef.nodes[k].type === 'task.start') ||
    'start';

  const instance = await flowInstanceRepository.create({
    workspaceId,
    flowKey,
    flowVersion: flowSpec.version,
    subjectType,
    subjectId,
    currentNode: startNodeKey,
    orgId: orgId || null,
    regionId: regionId || null,
    districtId: districtId || null,
    runtimeContext: {
      formData: initialData || {},
      startedBy: userId,
      startedByRole: userRole,
      startedAt: new Date().toISOString(),
    },
  });

  await flowInstanceHistoryRepository.create({
    instanceId: instance.id,
    fromNode: null,
    toNode: startNodeKey,
    action: 'START',
    actorId: userId || 'system',
    actorRole: userRole || 'system',
  });

  const startNode = flowDef.nodes[startNodeKey];
  let currentNode = startNodeKey;

  if (startNode && startNode.next) {
    currentNode = startNode.next;
    await flowInstanceRepository.updateCurrentNode(instance.id, currentNode);

    await flowInstanceHistoryRepository.create({
      instanceId: instance.id,
      fromNode: startNodeKey,
      toNode: currentNode,
      action: 'AUTO_ADVANCE',
      actorId: 'system',
      actorRole: 'system',
    });

    instance.currentNode = currentNode;
  }

  let runtimeContext: Record<string, unknown> = {
    ...(instance.runtimeContext as Record<string, unknown>),
  };

  // پیشروی خودکار روی نودهای task.query تا به نود غیراستعلام برسیم
  while (currentNode) {
    const nodeDef = flowDef.nodes[currentNode];
    if (!nodeDef || nodeDef.type !== 'task.query') break;

    const config = (nodeDef.config || {}) as Record<string, unknown>;
    const result = await runQueryTaskFromNodeConfig({
      config,
      context: runtimeContext,
      userRole,
      periodCheck,
    });

    runtimeContext = { ...runtimeContext, ...result.outputVars };
    await flowInstanceRepository.updateCurrentNode(instance.id, currentNode, runtimeContext);

    if (!result.valid) {
      instance.currentNode = currentNode;
      instance.runtimeContext = runtimeContext;
      return {
        instance,
        success: true,
        error: config.queryType === 'period_check' ? 'دوره پر کردن فرم فعال نیست' : 'دسترسی مجاز نیست',
        code: result.valid ? undefined : 'QUERY_TASK_INVALID',
      };
    }

    const nextNode = nodeDef.next;
    if (!nextNode) break;

    await flowInstanceHistoryRepository.create({
      instanceId: instance.id,
      fromNode: currentNode,
      toNode: nextNode,
      action: 'AUTO_ADVANCE',
      actorId: 'system',
      actorRole: 'system',
    });

    currentNode = nextNode;
    await flowInstanceRepository.updateCurrentNode(instance.id, currentNode, runtimeContext);
  }

  instance.currentNode = currentNode;
  instance.runtimeContext = runtimeContext;

  const lastNodeDef = flowDef.nodes[currentNode];
  if (lastNodeDef && lastNodeDef.type === 'task.form') {
    const fk = lastNodeDef.formKey ?? (lastNodeDef.config as { formKey?: string } | undefined)?.formKey;
    const ar =
      lastNodeDef.assignedRole ??
      (lastNodeDef.config as { assignedRole?: string } | undefined)?.assignedRole;
    if (fk) {
      await taskInstanceRepository.upsert({
        instanceId: instance.id,
        nodeId: currentNode,
        taskKey: fk,
        assignedRole: ar || 'USER',
        status: 'OPEN',
      });
    }
  }

  return {
    instance,
    success: true,
  };
}
