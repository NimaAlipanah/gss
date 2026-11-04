import { flowInstanceRepository, flowSpecRepository, flowInstanceHistoryRepository } from '../../repositories/index.js';
import { FlowInstance, FlowInstanceHistory } from '../../models/index.js';

export interface GetFlowInstanceInput {
  instanceId: string;
  includeHistory?: boolean;
  /** حداکثر تعداد رکورد تاریخچه (پیش‌فرض ۲۰) */
  historyLimit?: number;
}

export interface GetFlowInstanceResult {
  instance: FlowInstance | null;
  flowSpec: any | null;
  currentNodeInfo: {
    type: string;
    name?: string;
    formKey?: string;
    formVersion?: number;
    assignedRole?: string;
  } | null;
  history?: FlowInstanceHistory[];
  found: boolean;
}

interface FlowDef {
  nodes: Record<string, {
    type: string;
    name?: string;
    formKey?: string;
    assignedRole?: string;
    next?: string;
    config?: { formKey?: string; formVersion?: number; assignedRole?: string };
  }>;
}

export async function getFlowInstance(input: GetFlowInstanceInput): Promise<GetFlowInstanceResult> {
  const { instanceId, includeHistory = true, historyLimit = 20 } = input;

  const instance = await flowInstanceRepository.findById(instanceId);
  if (!instance) {
    return {
      instance: null,
      flowSpec: null,
      currentNodeInfo: null,
      found: false,
    };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return {
      instance,
      flowSpec: null,
      currentNodeInfo: null,
      found: true,
    };
  }

  const flowDef = flowSpec.spec as FlowDef;
  const currentNodeDef = flowDef.nodes[instance.currentNode];
  const nodeFormKey = currentNodeDef?.formKey ?? currentNodeDef?.config?.formKey;
  const nodeFormVersion = currentNodeDef?.config?.formVersion;
  const nodeAssignedRole = currentNodeDef?.assignedRole ?? currentNodeDef?.config?.assignedRole;

  let history: FlowInstanceHistory[] | undefined;
  if (includeHistory) {
    const limit = Math.min(Math.max(1, historyLimit), 200);
    history = await flowInstanceHistoryRepository.findByInstanceId(instanceId, limit);
  }

  return {
    instance,
    flowSpec: flowSpec,
    currentNodeInfo: currentNodeDef ? {
      type: currentNodeDef.type,
      name: currentNodeDef.name,
      formKey: nodeFormKey,
      formVersion: nodeFormVersion,
      assignedRole: nodeAssignedRole,
    } : null,
    history,
    found: true,
  };
}
