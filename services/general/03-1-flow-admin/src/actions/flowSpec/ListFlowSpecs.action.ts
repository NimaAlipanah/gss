import {
  flowSpecRepository,
  ruleSpecRepository,
  taskSpecRepository,
  FlowSpecFilterOptions,
  PaginatedResult,
} from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { materializeFlowSpecRefs } from './materializeFlowSpecRefs.js';

export interface ListFlowSpecsInput {
  workspaceId?: string;
  status?: string;
  domain?: string;
  page?: number;
  limit?: number;
}

export async function listFlowSpecs(input: ListFlowSpecsInput): Promise<PaginatedResult<FlowSpec>> {
  const options: FlowSpecFilterOptions = {
    workspaceId: input.workspaceId,
    status: input.status as any,
    domain: input.domain,
    page: input.page || 1,
    limit: input.limit || 20,
  };

  const result = await flowSpecRepository.findAll(options);
  await Promise.all(
    result.items.map(async (row) => {
      if (!row?.spec || typeof row.spec !== 'object') return;
      // در لیست، برای DRAFT spec خام نگه داشته می‌شود تا JSON preview/export با دیتابیس یکسان باشد.
      if (row.status !== 'DRAFT') {
        row.spec = (await materializeFlowSpecRefs(row.spec as Record<string, unknown>, {
          ruleSpecRepository,
          taskSpecRepository,
        })) as object;
      }
    })
  );
  return result;
}
