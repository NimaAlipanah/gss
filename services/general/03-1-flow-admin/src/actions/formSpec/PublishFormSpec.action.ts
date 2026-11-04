import { formSpecRepository } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface PublishFormSpecInput {
  workspaceId?: string;
  id: string;
}

export interface PublishFormSpecResult {
  formSpec: FormSpec | null;
  success: boolean;
  error?: string;
}

export async function publishFormSpec(input: PublishFormSpecInput): Promise<PublishFormSpecResult> {
  const { id } = input;

  const [affectedCount, affectedRows] = await formSpecRepository.publish(id, input.workspaceId);

  if (affectedCount === 0) {
    return {
      formSpec: null,
      success: false,
      error: 'فرم یافت نشد یا قابل انتشار نیست',
    };
  }

  const row = affectedRows[0];
  const ws = String(input.workspaceId ?? row.workspaceId ?? '').trim();
  const key = String(row.key ?? '').trim();
  if (ws && key) {
    const { invalidateFormSpecHttpCache } = await import('../../lib/redisHttpCache/publishCacheInvalidate.js');
    await invalidateFormSpecHttpCache(ws, key);
  }

  return {
    formSpec: row,
    success: true,
  };
}
