import { Op, WhereOptions } from 'sequelize';
import { TaskInstance, TaskInstanceAttributes, TaskInstanceCreationAttributes, TaskInstanceStatus, FlowInstance } from '../models/index.js';
import sequelize from '../db/sequelize.js';

export interface TaskInstanceFilterOptions {
  instanceId?: string;
  assignedRole?: string;
  assignedUserId?: string;
  status?: TaskInstanceStatus | TaskInstanceStatus[];
  orgId?: string;
  regionId?: string;
  districtId?: string;
  flowKey?: string;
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

export class TaskInstanceRepository {
  async findAll(options: TaskInstanceFilterOptions = {}): Promise<PaginatedResult<TaskInstance>> {
    const { instanceId, assignedRole, assignedUserId, status, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<TaskInstanceAttributes> = {};
    if (instanceId) where.instanceId = instanceId;
    if (assignedRole) where.assignedRole = assignedRole;
    if (assignedUserId) where.assignedUserId = assignedUserId;
    if (status) {
      where.status = Array.isArray(status) ? { [Op.in]: status } : status;
    }

    const { count: total, rows: items } = await TaskInstance.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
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

  async findById(id: string): Promise<TaskInstance | null> {
    return TaskInstance.findByPk(id);
  }

  async findByIdWithInstance(id: string): Promise<TaskInstance | null> {
    return TaskInstance.findByPk(id, {
      include: [{ model: FlowInstance, as: 'flowInstance' }],
    });
  }

  async findByInstanceId(instanceId: string): Promise<TaskInstance[]> {
    return TaskInstance.findAll({
      where: { instanceId },
      order: [['createdAt', 'DESC']],
    });
  }

  async findByInstanceAndNode(instanceId: string, nodeId: string): Promise<TaskInstance | null> {
    return TaskInstance.findOne({
      where: { instanceId, nodeId },
    });
  }

  async findMyTasks(
    assignedRole: string,
    options: {
      workspaceId: string;
      status?: TaskInstanceStatus[];
      orgId?: string;
      regionId?: string;
      districtId?: string;
      flowKey?: string;
    },
  ): Promise<TaskInstance[]> {
    const {
      workspaceId,
      status = ['OPEN', 'IN_PROGRESS'],
      orgId,
      regionId,
      districtId,
      flowKey,
    } = options;

    const instanceWhere: WhereOptions<any> = { status: 'ACTIVE', workspaceId };
    if (orgId) instanceWhere.orgId = orgId;
    if (regionId) instanceWhere.regionId = regionId;
    if (districtId) instanceWhere.districtId = districtId;
    if (flowKey) instanceWhere.flowKey = flowKey;

    return TaskInstance.findAll({
      where: {
        assignedRole,
        status: { [Op.in]: status },
      },
      include: [
        {
          model: FlowInstance,
          as: 'flowInstance',
          where: instanceWhere,
          required: true,
        },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async create(data: TaskInstanceCreationAttributes): Promise<TaskInstance> {
    return TaskInstance.create(data);
  }

  async upsert(data: TaskInstanceCreationAttributes): Promise<[TaskInstance, boolean | null]> {
    return TaskInstance.upsert(data, {
      returning: true,
    });
  }

  async update(id: string, data: Partial<TaskInstanceAttributes>): Promise<[number, TaskInstance[]]> {
    return TaskInstance.update(data, {
      where: { id },
      returning: true,
    });
  }

  async claim(id: string, userId: string): Promise<[number, TaskInstance[]]> {
    return TaskInstance.update(
      { 
        status: 'IN_PROGRESS', 
        assignedUserId: userId,
        startedAt: new Date(),
      },
      { where: { id, status: 'OPEN' }, returning: true }
    );
  }

  async complete(id: string, decision?: string, comment?: string, outputData?: object): Promise<[number, TaskInstance[]]> {
    const data: Partial<TaskInstanceAttributes> = {
      status: 'COMPLETED',
      completedAt: new Date(),
    };
    if (decision) data.decision = decision;
    if (comment) data.comment = comment;
    if (outputData) data.outputData = outputData;

    return TaskInstance.update(data, {
      where: { id },
      returning: true,
    });
  }

  async cancel(id: string): Promise<[number, TaskInstance[]]> {
    return TaskInstance.update(
      { status: 'CANCELLED' },
      { where: { id }, returning: true }
    );
  }

  /** علامت‌زدن تسک‌های نود فعلی به‌عنوان انجام‌شده (سازگار با flow-orchestrator: status = DONE) */
  async markDoneByInstanceAndNode(instanceId: string, nodeId: string): Promise<number> {
    const [count] = await TaskInstance.update(
      { status: 'COMPLETED' as TaskInstanceStatus },
      { where: { instanceId, nodeId } }
    );
    return count;
  }

  async countByStatus(): Promise<{ status: string; count: number }[]> {
    const result = await TaskInstance.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }

  async countByRole(): Promise<{ assignedRole: string; count: number }[]> {
    const result = await TaskInstance.findAll({
      attributes: [
        'assignedRole',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      where: { status: { [Op.in]: ['OPEN', 'IN_PROGRESS'] } },
      group: ['assignedRole'],
      raw: true,
    });
    return result as unknown as { assignedRole: string; count: number }[];
  }
}

export default new TaskInstanceRepository();
