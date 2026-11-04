import { flowSpecRepository } from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { canonicalizeFlowSpecEntity } from './canonicalizeFlowSpec.js';

export interface ArchiveFlowSpecInput {
  workspaceId?: string;
  id: string;
}

export interface ArchiveFlowSpecResult {
  flowSpec: FlowSpec | null;
  success: boolean;
  error?: string;
}

export async function archiveFlowSpec(input: ArchiveFlowSpecInput): Promise<ArchiveFlowSpecResult> {
  const { id } = input;

  const [affectedCount, affectedRows] = await flowSpecRepository.archive(id, input.workspaceId);

  if (affectedCount === 0) {
    return {
      flowSpec: null,
      success: false,
      error: 'فلو یافت نشد',
    };
  }

  return {
    flowSpec: canonicalizeFlowSpecEntity(affectedRows[0]),
    success: true,
  };
}
