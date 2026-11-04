import { taskInstanceRepository, flowSpecRepository } from '../../repositories/index.js';

export interface GetMyTasksInput {
  workspaceId: string;
  userRole: string;
  userId?: string;
  orgId?: string;
  regionId?: string;
  districtId?: string;
  flowKey?: string;
  status?: string;
}

export interface TaskWithDetails {
  id: string;
  instanceId: string;
  nodeId: string;
  taskKey: string | null;
  flowKey: string;
  flowName: string;
  subjectType: string;
  subjectId: string;
  assignedRole: string | null;
  status: string;
  nodeName?: string;
  formKey?: string;
  formData?: Record<string, unknown>;
  createdAt: Date;
}

export interface GetMyTasksResult {
  tasks: TaskWithDetails[];
  success: boolean;
  error?: string;
}

export async function getMyTasks(input: GetMyTasksInput): Promise<GetMyTasksResult> {
  const { workspaceId, userRole, orgId, regionId, districtId, flowKey, status } = input;

  if (!userRole) {
    return {
      tasks: [],
      success: false,
      error: 'userRole الزامی است',
    };
  }

  const statusArray = status 
    ? [status as any] 
    : ['OPEN', 'IN_PROGRESS'] as any[];

  const tasks = await taskInstanceRepository.findMyTasks(userRole, {
    workspaceId,
    status: statusArray,
    orgId,
    regionId,
    districtId,
    flowKey,
  });

  const tasksWithDetails: TaskWithDetails[] = [];

  for (const task of tasks) {
    const flowInstance = (task as any).flowInstance;
    if (!flowInstance) continue;

    const flowSpec = await flowSpecRepository.findByKeyAndVersion(
      flowInstance.workspaceId,
      flowInstance.flowKey,
      flowInstance.flowVersion,
    );

    let nodeName: string | undefined;
    let formKey: string | undefined;

    if (flowSpec) {
      const flowDef = flowSpec.spec as { nodes: Record<string, { name?: string; formKey?: string }> };
      const nodeInfo = flowDef.nodes[task.nodeId];
      if (nodeInfo) {
        nodeName = nodeInfo.name;
        formKey = nodeInfo.formKey;
      }
    }

    tasksWithDetails.push({
      id: task.id,
      instanceId: task.instanceId,
      nodeId: task.nodeId,
      taskKey: task.taskKey,
      flowKey: flowInstance.flowKey,
      flowName: flowSpec?.name || flowInstance.flowKey,
      subjectType: flowInstance.subjectType,
      subjectId: flowInstance.subjectId,
      assignedRole: task.assignedRole,
      status: task.status,
      nodeName,
      formKey,
      formData: (flowInstance.runtimeContext as any)?.formData,
      createdAt: task.createdAt,
    });
  }

  return {
    tasks: tasksWithDetails,
    success: true,
  };
}
