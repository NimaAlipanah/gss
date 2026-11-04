import { Op, WhereOptions } from 'sequelize';
import { FlowSpec, FlowSpecAttributes, FlowSpecCreationAttributes, FlowSpecStatus } from '../models/index.js';

export interface FlowSpecFilterOptions {
  workspaceId?: string;
  status?: FlowSpecStatus;
  key?: string;
  /** فیلتر دامنهٔ Workflow Studio / runtime (مثلاً pre-registration) */
  domain?: string;
  page?: number;
  limit?: number;
  /** پیش‌فرض false — لیست کاتالوگ بدون ستون spec (JSONB سنگین) */
  includeSpec?: boolean;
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
    const { workspaceId, status, domain, page = 1, limit = 20, includeSpec = true } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<FlowSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (status) {
      where.status = status;
    }
    if (domain && String(domain).trim()) {
      where.domain = String(domain).trim();
    }

    const queryOptions = {
      where,
      order: [['updatedAt', 'DESC']] as [string, string][],
      limit: effectiveLimit,
      offset,
      ...(includeSpec ? {} : { attributes: { exclude: ['spec'] } }),
    };

    const { count: total, rows: items } = await FlowSpec.findAndCountAll(queryOptions);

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

  async findById(id: string): Promise<FlowSpec | null> {
    return FlowSpec.findByPk(id);
  }

  async findByKey(workspaceId: string, key: string): Promise<FlowSpec | null> {
    return FlowSpec.findOne({
      where: { workspaceId, key },
      order: [['version', 'DESC']],
    });
  }

  async findLatestPublished(workspaceId: string, key: string): Promise<FlowSpec | null> {
    return FlowSpec.findOne({
      where: { workspaceId, key, status: 'PUBLISHED' },
      order: [['version', 'DESC']],
    });
  }

  /** همهٔ نسخه‌های منتشرشده workspace — برای ایندکس iamRoleBindings (جدیدترین نسخهٔ هر key اول می‌آید). */
  async findAllPublishedForWorkspace(workspaceId: string): Promise<FlowSpec[]> {
    return FlowSpec.findAll({
      where: { workspaceId, status: 'PUBLISHED' },
      order: [
        ['key', 'ASC'],
        ['version', 'DESC'],
      ],
    });
  }

  async findByKeyAndVersion(workspaceId: string, key: string, version: number): Promise<FlowSpec | null> {
    return FlowSpec.findOne({
      where: { workspaceId, key, version },
    });
  }

  async getNextVersion(workspaceId: string, key: string): Promise<number> {
    const result = await FlowSpec.max<number, FlowSpec>('version', { where: { workspaceId, key } });
    return (result || 0) + 1;
  }

  async create(data: FlowSpecCreationAttributes): Promise<FlowSpec> {
    return FlowSpec.create(data);
  }

  async update(id: string, data: Partial<FlowSpecAttributes>): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(data, {
      where: { id },
      returning: true,
    });
  }

  async updateDraft(id: string, data: Partial<FlowSpecAttributes>): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(data, {
      where: { id, status: 'DRAFT' },
      returning: true,
    });
  }

  async publish(id: string): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(
      { status: 'PUBLISHED' },
      { where: { id, status: 'DRAFT' }, returning: true }
    );
  }

  async archive(id: string): Promise<[number, FlowSpec[]]> {
    return FlowSpec.update(
      { status: 'ARCHIVED' },
      { where: { id }, returning: true }
    );
  }

  async delete(id: string): Promise<number> {
    return FlowSpec.destroy({
      where: { id, status: 'DRAFT' },
    });
  }

  async countByStatus(): Promise<{ status: string; count: number }[]> {
    const result = await FlowSpec.findAll({
      attributes: [
        'status',
        [FlowSpec.sequelize!.fn('COUNT', FlowSpec.sequelize!.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }
}

export default new FlowSpecRepository();
