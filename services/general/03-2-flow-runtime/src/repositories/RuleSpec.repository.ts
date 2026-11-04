import { WhereOptions } from 'sequelize';
import { RuleSpec, RuleSpecAttributes, RuleSpecCreationAttributes, RuleSpecStatus } from '../models/index.js';

export interface RuleSpecFilterOptions {
  workspaceId?: string;
  status?: RuleSpecStatus;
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

export class RuleSpecRepository {
  async findAll(options: RuleSpecFilterOptions = {}): Promise<PaginatedResult<RuleSpec>> {
    const { workspaceId, status, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<RuleSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (status) {
      where.status = status;
    }

    const { count: total, rows: items } = await RuleSpec.findAndCountAll({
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

  async findById(id: string): Promise<RuleSpec | null> {
    return RuleSpec.findByPk(id);
  }

  async findByKey(workspaceId: string, key: string): Promise<RuleSpec | null> {
    return RuleSpec.findOne({
      where: { workspaceId, key },
      order: [['version', 'DESC']],
    });
  }

  async findLatestPublished(workspaceId: string, key: string): Promise<RuleSpec | null> {
    return RuleSpec.findOne({
      where: { workspaceId, key, status: 'PUBLISHED' },
      order: [['version', 'DESC']],
    });
  }

  async findByKeyAndVersion(workspaceId: string, key: string, version: number): Promise<RuleSpec | null> {
    return RuleSpec.findOne({
      where: { workspaceId, key, version },
    });
  }

  async getNextVersion(workspaceId: string, key: string): Promise<number> {
    const result = await RuleSpec.max<number, RuleSpec>('version', { where: { workspaceId, key } });
    return (result || 0) + 1;
  }

  async create(data: RuleSpecCreationAttributes): Promise<RuleSpec> {
    return RuleSpec.create(data);
  }

  async update(id: string, data: Partial<RuleSpecAttributes>): Promise<[number, RuleSpec[]]> {
    return RuleSpec.update(data, {
      where: { id },
      returning: true,
    });
  }

  async updateDraft(id: string, data: Partial<RuleSpecAttributes>): Promise<[number, RuleSpec[]]> {
    return RuleSpec.update(data, {
      where: { id, status: 'DRAFT' },
      returning: true,
    });
  }

  async publish(id: string): Promise<[number, RuleSpec[]]> {
    return RuleSpec.update(
      { status: 'PUBLISHED' },
      { where: { id, status: 'DRAFT' }, returning: true }
    );
  }

  async archive(id: string): Promise<[number, RuleSpec[]]> {
    return RuleSpec.update(
      { status: 'ARCHIVED' },
      { where: { id }, returning: true }
    );
  }

  async delete(id: string): Promise<number> {
    return RuleSpec.destroy({
      where: { id, status: 'DRAFT' },
    });
  }

  async countByStatus(): Promise<{ status: string; count: number }[]> {
    const result = await RuleSpec.findAll({
      attributes: [
        'status',
        [RuleSpec.sequelize!.fn('COUNT', RuleSpec.sequelize!.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }
}

export default new RuleSpecRepository();
