import { flowInstanceRepository } from '../../repositories/index.js';
import { FlowInstance, FlowInstanceStatus } from '../../models/index.js';

export interface GetInstancesBySubjectInput {
  workspaceId: string;
  subjectType: string;
  subjectId: string;
  flowKey?: string;
  status?: string;
}

export interface GetInstancesBySubjectResult {
  instances: FlowInstance[];
}

export async function getInstancesBySubject(input: GetInstancesBySubjectInput): Promise<GetInstancesBySubjectResult> {
  const { workspaceId, subjectType, subjectId, flowKey, status } = input;

  const instances = await flowInstanceRepository.findBySubject(
    subjectType,
    subjectId,
    flowKey,
    status as FlowInstanceStatus,
    workspaceId,
  );

  return { instances };
}
