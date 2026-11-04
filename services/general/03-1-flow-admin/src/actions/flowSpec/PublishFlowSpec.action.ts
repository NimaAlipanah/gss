import { flowSpecRepository } from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { canonicalizeFlowSpecEntity } from './canonicalizeFlowSpec.js';

export interface PublishFlowSpecInput {
  workspaceId?: string;
  id: string;
}

export interface PublishFlowSpecResult {
  flowSpec: FlowSpec | null;
  success: boolean;
  error?: string;
}

export async function publishFlowSpec(input: PublishFlowSpecInput): Promise<PublishFlowSpecResult> {
  const { id } = input;

  const [affectedCount, affectedRows] = await flowSpecRepository.publish(id, input.workspaceId);

  if (affectedCount === 0) {
    return {
      flowSpec: null,
      success: false,
      error: 'فلو یافت نشد یا قابل انتشار نیست',
    };
  }

  const row = affectedRows[0];
  const ws = String(input.workspaceId ?? row.workspaceId ?? '').trim();
  const key = String(row.key ?? '').trim();
  if (ws && key) {
    const { invalidateFlowSpecHttpCache } = await import('../../lib/redisHttpCache/publishCacheInvalidate.js');
    await invalidateFlowSpecHttpCache(ws, key);
  }

  return {
    flowSpec: canonicalizeFlowSpecEntity(row),
    success: true,
  };
}
