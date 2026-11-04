import { Op, WhereOptions } from 'sequelize';
import { FlowInstance, FlowInstanceAttributes, FlowInstanceCreationAttributes, FlowInstanceStatus, TaskInstance, FlowInstanceHistory, FlowSpec } from '../models/index.js';
import sequelize from '../db/sequelize.js';

export interface FlowInstanceFilterOptions {
  flowKey?: string;
  subjectType?: string;
  subjectId?: string;
  status?: FlowInstanceStatus;
  orgId?: string;
  regionId?: string;
  districtId?: string;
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

export class FlowInstanceRepository {
  async findAll(options: FlowInstanceFilterOptions = {}): Promise<PaginatedResult<FlowInstance>> {
    const { flowKey, subjectType, subjectId, status, orgId, regionId, districtId, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<FlowInstanceAttributes> = {};
    if (flowKey) where.flowKey = flowKey;
    if (subjectType) where.subjectType = subjectType;
    if (subjectId) where.subjectId = subjectId;
    if (status) where.status = status;
    if (orgId) where.orgId = orgId;
    if (regionId) where.regionId = regionId;
    if (districtId) where.districtId = districtId;

    const { count: total, rows: items } = await FlowInstance.findAndCountAll({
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

  async findById(id: string): Promise<FlowInstance | null> {
    return FlowInstance.findByPk(id);
  }

  async findByIdWithRelations(id: string): Promise<FlowInstance | null> {
    return FlowInstance.findByPk(id, {
      include: [
        { model: TaskInstance, as: 'taskInstances' },
        { model: FlowInstanceHistory, as: 'history', order: [['createdAt', 'DESC']], limit: 20 },
      ],
    });
  }

  async findBySubject(subjectType: string, subjectId: string, flowKey?: string, status?: FlowInstanceStatus): Promise<FlowInstance[]> {
    const where: WhereOptions<FlowInstanceAttributes> = {
      subjectType,
      subjectId,
    };
    if (flowKey) where.flowKey = flowKey;
    if (status) where.status = status;

    return FlowInstance.findAll({
      where,
      order: [['createdAt', 'DESC']],
    });
  }

  async findActiveBySubject(subjectType: string, subjectId: string, flowKey: string): Promise<FlowInstance | null> {
    return FlowInstance.findOne({
      where: {
        flowKey,
        subjectType,
        subjectId,
        status: 'ACTIVE',
      },
    });
  }

  async create(data: FlowInstanceCreationAttributes): Promise<FlowInstance> {
    return FlowInstance.create(data);
  }

  async update(id: string, data: Partial<FlowInstanceAttributes>): Promise<[number, FlowInstance[]]> {
    return FlowInstance.update(data, {
      where: { id },
      returning: true,
    });
  }

  async updateCurrentNode(id: string, currentNode: string, runtimeContext?: object): Promise<[number, FlowInstance[]]> {
    const data: Partial<FlowInstanceAttributes> = { currentNode };
    if (runtimeContext) data.runtimeContext = runtimeContext;
    
    return FlowInstance.update(data, {
      where: { id },
      returning: true,
    });
  }

  async updateStatus(id: string, status: FlowInstanceStatus): Promise<[number, FlowInstance[]]> {
    return FlowInstance.update(
      { status },
      { where: { id }, returning: true }
    );
  }

  async complete(id: string): Promise<[number, FlowInstance[]]> {
    return this.updateStatus(id, 'COMPLETED');
  }

  async cancel(id: string): Promise<[number, FlowInstance[]]> {
    return this.updateStatus(id, 'CANCELLED');
  }

  async suspend(id: string): Promise<[number, FlowInstance[]]> {
    return this.updateStatus(id, 'SUSPENDED');
  }

  async countByStatus(): Promise<{ status: string; count: number }[]> {
    const result = await FlowInstance.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }

  async countByFlowKey(): Promise<{ flowKey: string; count: number }[]> {
    const result = await FlowInstance.findAll({
      attributes: [
        'flowKey',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['flowKey'],
      raw: true,
    });
    return result as unknown as { flowKey: string; count: number }[];
  }
}

export default new FlowInstanceRepository();
