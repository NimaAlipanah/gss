import { WhereOptions } from 'sequelize';
import { FormSpec, FormSpecAttributes, FormSpecCreationAttributes, FormSpecStatus } from '../models/index.js';

export interface FormSpecFilterOptions {
  workspaceId?: string;
  status?: FormSpecStatus;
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

export class FormSpecRepository {
  async findAll(options: FormSpecFilterOptions = {}): Promise<PaginatedResult<FormSpec>> {
    const { workspaceId, status, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<FormSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (status) {
      where.status = status;
    }

    const { count: total, rows: items } = await FormSpec.findAndCountAll({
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

  async findById(id: string): Promise<FormSpec | null> {
    return FormSpec.findByPk(id);
  }

  async findByKey(workspaceId: string, key: string): Promise<FormSpec | null> {
    return FormSpec.findOne({
      where: { workspaceId, key },
      order: [['version', 'DESC']],
    });
  }

  async findLatestPublished(workspaceId: string, key: string): Promise<FormSpec | null> {
    return FormSpec.findOne({
      where: { workspaceId, key, status: 'PUBLISHED' },
      order: [['version', 'DESC']],
    });
  }

  async findByKeyAndVersion(workspaceId: string, key: string, version: number): Promise<FormSpec | null> {
    return FormSpec.findOne({
      where: { workspaceId, key, version },
    });
  }

  async getNextVersion(workspaceId: string, key: string): Promise<number> {
    const result = await FormSpec.max<number, FormSpec>('version', { where: { workspaceId, key } });
    return (result || 0) + 1;
  }

  async create(data: FormSpecCreationAttributes): Promise<FormSpec> {
    return FormSpec.create(data);
  }

  async update(id: string, data: Partial<FormSpecAttributes>): Promise<[number, FormSpec[]]> {
    return FormSpec.update(data, {
      where: { id },
      returning: true,
    });
  }

  async updateDraft(id: string, data: Partial<FormSpecAttributes>): Promise<[number, FormSpec[]]> {
    return FormSpec.update(data, {
      where: { id, status: 'DRAFT' },
      returning: true,
    });
  }

  async publish(id: string): Promise<[number, FormSpec[]]> {
    return FormSpec.update(
      { status: 'PUBLISHED' },
      { where: { id, status: 'DRAFT' }, returning: true }
    );
  }

  async archive(id: string): Promise<[number, FormSpec[]]> {
    return FormSpec.update(
      { status: 'ARCHIVED' },
      { where: { id }, returning: true }
    );
  }

  async delete(id: string): Promise<number> {
    return FormSpec.destroy({
      where: { id, status: 'DRAFT' },
    });
  }

  async countByStatus(): Promise<{ status: string; count: number }[]> {
    const result = await FormSpec.findAll({
      attributes: [
        'status',
        [FormSpec.sequelize!.fn('COUNT', FormSpec.sequelize!.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }
}

export default new FormSpecRepository();
