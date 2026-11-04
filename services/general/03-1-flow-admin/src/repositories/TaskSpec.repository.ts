import { WhereOptions } from 'sequelize';
import { TaskSpec, TaskSpecAttributes, TaskSpecCreationAttributes, TaskSpecStatus } from '../models/index.js';

export interface TaskSpecFilterOptions {
  workspaceId?: string;
  status?: TaskSpecStatus;
  taskType?: string;
  key?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class TaskSpecRepository {
  async findAll(options: TaskSpecFilterOptions = {}): Promise<PaginatedResult<TaskSpec>> {
    const { workspaceId, status, taskType, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<TaskSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (status) {
      where.status = status;
    }
    if (taskType) {
      where.taskType = taskType;
    }

    const { count: total, rows: items } = await TaskSpec.findAndCountAll({
      where,
      order: [['updatedAt', 'DESC']],
      limit: effectiveLimit,
      offset,
    });

    return {
      items,
      pagination: {
        page,
        limit: effectiveLimit,
        total,
        totalPages: Math.ceil(total / effectiveLimit),
      },
    };
  }

  async findById(id: string, workspaceId?: string): Promise<TaskSpec | null> {
    return TaskSpec.findOne({ where: { id, ...(workspaceId ? { workspaceId } : {}) } });
  }

  async findByKey(key: string): Promise<TaskSpec | null> {
    return TaskSpec.findOne({
      where: { key },
      order: [['version', 'DESC']],
    });
  }

  async findLatestPublished(key: string): Promise<TaskSpec | null> {
    return TaskSpec.findOne({
      where: { key, status: 'PUBLISHED' },
      order: [['version', 'DESC']],
    });
  }

  async findByKeyAndVersion(key: string, version: number): Promise<TaskSpec | null> {
    return TaskSpec.findOne({
      where: { key, version },
    });
  }

  async findByTaskType(taskType: string): Promise<TaskSpec[]> {
    return TaskSpec.findAll({
      where: { taskType, status: 'PUBLISHED' },
      order: [['key', 'ASC'], ['version', 'DESC']],
    });
  }

  async getNextVersion(key: string, workspaceId?: string): Promise<number> {
    const result = await TaskSpec.max<number, TaskSpec>('version', { where: { key, ...(workspaceId ? { workspaceId } : {}) } });
    return (result || 0) + 1;
  }

  async create(data: TaskSpecCreationAttributes): Promise<TaskSpec> {
    return TaskSpec.create(data);
  }

  async update(id: string, data: Partial<TaskSpecAttributes>): Promise<[number, TaskSpec[]]> {
    return TaskSpec.update(data, {
      where: { id },
      returning: true,
    });
  }

  async updateDraft(id: string, data: Partial<TaskSpecAttributes>): Promise<[number, TaskSpec[]]> {
    return TaskSpec.update(data, {
      where: { id, status: 'DRAFT' },
      returning: true,
    });
  }

  async publish(id: string): Promise<[number, TaskSpec[]]> {
    return TaskSpec.update(
      { status: 'PUBLISHED' },
      { where: { id, status: 'DRAFT' }, returning: true }
    );
  }

  async archive(id: string): Promise<[number, TaskSpec[]]> {
    return TaskSpec.update(
      { status: 'ARCHIVED' },
      { where: { id }, returning: true }
    );
  }

  async delete(id: string): Promise<number> {
    return TaskSpec.destroy({
      where: { id, status: 'DRAFT' },
    });
  }

  async countByStatus(workspaceId?: string): Promise<{ status: string; count: number }[]> {
    const result = await TaskSpec.findAll({
      attributes: [
        'status',
        [TaskSpec.sequelize!.fn('COUNT', TaskSpec.sequelize!.col('id')), 'count'],
      ],
      where: workspaceId ? { workspaceId } : undefined,
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }
}

export default new TaskSpecRepository();
