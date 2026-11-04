import { flowSpecRepository, ruleSpecRepository, taskSpecRepository } from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { materializeFlowSpecRefs } from './materializeFlowSpecRefs.js';

export interface GetFlowSpecInput {
  workspaceId?: string;
  id?: string;
  key?: string;
  published?: boolean;
}

export interface GetFlowSpecResult {
  flowSpec: FlowSpec | null;
  found: boolean;
}

export async function getFlowSpec(input: GetFlowSpecInput): Promise<GetFlowSpecResult> {
  let flowSpec: FlowSpec | null = null;

  if (input.id) {
    flowSpec = await flowSpecRepository.findById(input.id, input.workspaceId);
  } else if (input.key) {
    if (input.published) {
      flowSpec = await flowSpecRepository.findLatestPublished(input.key, input.workspaceId);
    } else {
      flowSpec = await flowSpecRepository.findByKey(input.key, input.workspaceId);
    }
  }

  if (flowSpec?.spec && typeof flowSpec.spec === 'object') {
    // برای DRAFT باید spec خام DB نمایش داده شود تا ادیتور دقیقا همان چیزی را ببیند که ذخیره شده است.
    // materialize فقط برای نسخه‌های غیر-DRAFT (مثل PUBLISHED) لازم است.
    if (flowSpec.status !== 'DRAFT') {
      const normalizedSpec = await materializeFlowSpecRefs(flowSpec.spec as Record<string, unknown>, {
        ruleSpecRepository,
        taskSpecRepository,
      });
      flowSpec.spec = normalizedSpec as object;
    }
  }

  return {
    flowSpec,
    found: flowSpec !== null,
  };
}
