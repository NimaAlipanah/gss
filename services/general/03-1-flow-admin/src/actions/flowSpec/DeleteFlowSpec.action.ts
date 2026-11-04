import { flowSpecRepository } from '../../repositories/index.js';

export interface DeleteFlowSpecInput {
  workspaceId?: string;
  id: string;
}

export interface DeleteFlowSpecResult {
  success: boolean;
  error?: string;
}

export async function deleteFlowSpec(input: DeleteFlowSpecInput): Promise<DeleteFlowSpecResult> {
  const { id } = input;

  const deletedCount = await flowSpecRepository.delete(id, input.workspaceId);

  if (deletedCount === 0) {
    return {
      success: false,
      error: 'فلو یافت نشد یا قابل حذف نیست (فقط پیش‌نویس‌ها قابل حذف هستند)',
    };
  }

  return {
    success: true,
  };
}
