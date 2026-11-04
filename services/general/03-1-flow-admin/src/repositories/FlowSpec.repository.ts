import { Op, WhereOptions } from 'sequelize';
import { FlowSpec, FlowSpecAttributes, FlowSpecCreationAttributes, FlowSpecStatus } from '../models/index.js';

export interface FlowSpecFilterOptions {
  workspaceId?: string;
  /** Single status or comma-separated list e.g. "DRAFT,PUBLISHED" */
  status?: FlowSpecStatus | string;
  key?: string;
  domain?: string;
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

export class FlowSpecRepository {
  async findAll(options: FlowSpecFilterOptions = {}): Promise<PaginatedResult<FlowSpec>> {
    const { workspaceId, status, domain, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<FlowSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (status) {
      const statusList = typeof status === 'string' && status.includes(',')
        ? (status.split(',').map(s => s.trim()).filter(Boolean) as FlowSpecStatus[])
        : [ status as FlowSpecStatus ];
      where.status = statusList.length === 1 ? statusList[0] : { [Op.in]: statusList };
    }
    if (domain) {
      where.domain = domain;
    }

    const { count: total, rows: items } = await FlowSpec.findAndCountAll({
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

  async findById(id: string, workspaceId?: string): Promise<FlowSpec | null> {
    return FlowSpec.findOne({ where: { id, ...(workspaceId ? { workspaceId } : {}) } });
  }

  async findByKey(key: string, workspaceId?: string): Promise<FlowSpec | null> {
    return FlowSpec.findOne({
      where: { key, ...(workspaceId ? { workspaceId } : {}) },
      order: [['version', 'DESC']],
    });
  }

  async findLatestPublished(key: string, workspaceId?: string): Promise<FlowSpec | null> {
    return FlowSpec.findOne({
      where: { key, status: 'PUBLISHED', ...(workspaceId ? { workspaceId } : {}) },
      order: [['version', 'DESC']],
    });
  }

  async findByKeyAndVersion(key: string, version: number, workspaceId?: string): Promise<FlowSpec | null> {
    return FlowSpec.findOne({
      where: { key, version, ...(workspaceId ? { workspaceId } : {}) },
    });
  }

  async getNextVersion(key: string, workspaceId?: string): Promise<number> {
    const result = await FlowSpec.max<number, FlowSpec>('version', { where: { key, ...(workspaceId ? { workspaceId } : {}) } });
    return (result || 0) + 1;
  }

  async create(data: FlowSpecCreationAttributes): Promise<FlowSpec> {
    return FlowSpec.create(data);
  }

  async update(id: string, data: Partial<FlowSpecAttributes>, workspaceId?: string): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(data, {
      where: { id, ...(workspaceId ? { workspaceId } : {}) },
      returning: true,
    });
  }

  async updateDraft(id: string, data: Partial<FlowSpecAttributes>, workspaceId?: string): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(data, {
      where: { id, status: 'DRAFT', ...(workspaceId ? { workspaceId } : {}) },
      returning: true,
    });
  }

  async publish(id: string, workspaceId?: string): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(
      { status: 'PUBLISHED' },
      { where: { id, status: 'DRAFT', ...(workspaceId ? { workspaceId } : {}) }, returning: true }
    );
  }

  async archive(id: string, workspaceId?: string): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(
      { status: 'ARCHIVED' },
      { where: { id, ...(workspaceId ? { workspaceId } : {}) }, returning: true }
    );
  }

  async delete(id: string, workspaceId?: string): Promise<number> {
    return FlowSpec.destroy({
      where: { id, status: { [Op.in]: [ 'DRAFT', 'ARCHIVED' ] }, ...(workspaceId ? { workspaceId } : {}) },
    });
  }

  async countByStatus(domain?: string, workspaceId?: string): Promise<{ status: string; count: number }[]> {
    const where: WhereOptions<FlowSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (domain) {
      where.domain = domain;
    }
    const result = await FlowSpec.findAll({
      attributes: [
        'status',
        [FlowSpec.sequelize!.fn('COUNT', FlowSpec.sequelize!.col('id')), 'count'],
      ],
      where,
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }

  async getDistinctDomains(workspaceId?: string): Promise<string[]> {
    const result = await FlowSpec.findAll({
      attributes: [[FlowSpec.sequelize!.fn('DISTINCT', FlowSpec.sequelize!.col('domain')), 'domain']],
      where: workspaceId ? { workspaceId } : undefined,
      raw: true,
    });
    return (result as unknown as { domain: string }[]).map(r => r.domain);
  }
}

export default new FlowSpecRepository();
