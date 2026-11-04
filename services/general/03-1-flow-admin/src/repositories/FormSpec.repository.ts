import { WhereOptions } from 'sequelize';
import { FormSpec, FormSpecAttributes, FormSpecCreationAttributes, FormSpecStatus } from '../models/index.js';

export interface FormSpecFilterOptions {
  workspaceId?: string;
  status?: FormSpecStatus;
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

export class FormSpecRepository {
  async findAll(options: FormSpecFilterOptions = {}): Promise<PaginatedResult<FormSpec>> {
    const { workspaceId, status, domain, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<FormSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (status) {
      where.status = status;
    }
    if (domain) {
      where.domain = domain;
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

  async findById(id: string, workspaceId?: string): Promise<FormSpec | null> {
    return FormSpec.findOne({ where: { id, ...(workspaceId ? { workspaceId } : {}) } });
  }

  async findByKey(key: string, workspaceId?: string): Promise<FormSpec | null> {
    return FormSpec.findOne({
      where: { key, ...(workspaceId ? { workspaceId } : {}) },
      order: [['version', 'DESC']],
    });
  }

  async findLatestPublished(key: string, workspaceId?: string): Promise<FormSpec | null> {
    return FormSpec.findOne({
      where: { key, status: 'PUBLISHED', ...(workspaceId ? { workspaceId } : {}) },
      order: [['version', 'DESC']],
    });
  }

  /** All versions for a form key, optionally filtered by status (e.g. PUBLISHED), newest first. */
  async findAllVersionsByKey(key: string, status?: FormSpecStatus, workspaceId?: string): Promise<FormSpec[]> {
    const where: WhereOptions<FormSpecAttributes> = { key, ...(workspaceId ? { workspaceId } : {}) };
    if (status) {
      where.status = status;
    }
    return FormSpec.findAll({
      where,
      order: [['version', 'DESC']],
    });
  }

  async findByKeyAndVersion(key: string, version: number, workspaceId?: string): Promise<FormSpec | null> {
    return FormSpec.findOne({
      where: { key, version, ...(workspaceId ? { workspaceId } : {}) },
    });
  }

  async getNextVersion(key: string, workspaceId?: string): Promise<number> {
    const result = await FormSpec.max<number, FormSpec>('version', { where: { key, ...(workspaceId ? { workspaceId } : {}) } });
    return (result || 0) + 1;
  }

  async create(data: FormSpecCreationAttributes): Promise<FormSpec> {
    return FormSpec.create(data);
  }

  async update(id: string, data: Partial<FormSpecAttributes>, workspaceId?: string): Promise<[number, FormSpec[]]> {
    return FormSpec.update(data, {
      where: { id, ...(workspaceId ? { workspaceId } : {}) },
      returning: true,
    });
  }

  async updateDraft(id: string, data: Partial<FormSpecAttributes>, workspaceId?: string): Promise<[number, FormSpec[]]> {
    return FormSpec.update(data, {
      where: { id, status: 'DRAFT', ...(workspaceId ? { workspaceId } : {}) },
      returning: true,
    });
  }

  async publish(id: string, workspaceId?: string): Promise<[number, FormSpec[]]> {
    return FormSpec.update(
      { status: 'PUBLISHED' },
      { where: { id, status: 'DRAFT', ...(workspaceId ? { workspaceId } : {}) }, returning: true }
    );
  }

  async archive(id: string, workspaceId?: string): Promise<[number, FormSpec[]]> {
    return FormSpec.update(
      { status: 'ARCHIVED' },
      { where: { id, ...(workspaceId ? { workspaceId } : {}) }, returning: true }
    );
  }

  async delete(id: string, workspaceId?: string): Promise<number> {
    return FormSpec.destroy({
      where: { id, status: 'DRAFT', ...(workspaceId ? { workspaceId } : {}) },
    });
  }

  async countByStatus(domain?: string, workspaceId?: string): Promise<{ status: string; count: number }[]> {
    const where: WhereOptions<FormSpecAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (domain) {
      where.domain = domain;
    }
    const result = await FormSpec.findAll({
      attributes: [
        'status',
        [FormSpec.sequelize!.fn('COUNT', FormSpec.sequelize!.col('id')), 'count'],
      ],
      where,
      group: ['status'],
      raw: true,
    });
    return result as unknown as { status: string; count: number }[];
  }

  async getDistinctDomains(workspaceId?: string): Promise<string[]> {
    const result = await FormSpec.findAll({
      attributes: [[FormSpec.sequelize!.fn('DISTINCT', FormSpec.sequelize!.col('domain')), 'domain']],
      where: workspaceId ? { workspaceId } : undefined,
      raw: true,
    });
    return (result as unknown as { domain: string }[]).map(r => r.domain).filter(Boolean);
  }
}

export default new FormSpecRepository();
