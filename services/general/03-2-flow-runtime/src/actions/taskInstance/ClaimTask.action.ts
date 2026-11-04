import { taskInstanceRepository } from '../../repositories/index.js';
import { TaskInstance } from '../../models/index.js';

export interface ClaimTaskInput {
  taskId: string;
  userId: string;
}

export interface ClaimTaskResult {
  task: TaskInstance | null;
  success: boolean;
  error?: string;
}

export async function claimTask(input: ClaimTaskInput): Promise<ClaimTaskResult> {
  const { taskId, userId } = input;

  const [affectedCount, affectedRows] = await taskInstanceRepository.claim(taskId, userId);

  if (affectedCount === 0) {
    return {
      task: null,
      success: false,
      error: 'تسک قابل گرفتن نیست یا قبلاً گرفته شده',
    };
  }

  return {
    task: affectedRows[0],
    success: true,
  };
}
