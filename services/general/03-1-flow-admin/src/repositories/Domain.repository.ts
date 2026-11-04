import { WhereOptions } from 'sequelize';
import { Domain, DomainAttributes, DomainCreationAttributes } from '../models/index.js';

export interface DomainFilterOptions {
  workspaceId?: string;
  isActive?: boolean;
}

export class DomainRepository {
  async findAll(options: DomainFilterOptions = {}): Promise<Domain[]> {
    const { workspaceId, isActive } = options;

    const where: WhereOptions<DomainAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    return Domain.findAll({
      where,
      order: [['name', 'ASC']],
    });
  }

  async findById(id: string, workspaceId?: string): Promise<Domain | null> {
    return Domain.findOne({ where: { id, ...(workspaceId ? { workspaceId } : {}) } });
  }

  async create(data: DomainCreationAttributes): Promise<Domain> {
    return Domain.create(data);
  }

  async update(id: string, data: Partial<DomainAttributes>, workspaceId?: string): Promise<[number, Domain[]]> {
    return Domain.update(data, {
      where: { id, ...(workspaceId ? { workspaceId } : {}) },
      returning: true,
    });
  }

  async delete(id: string, workspaceId?: string): Promise<number> {
    return Domain.destroy({
      where: { id, ...(workspaceId ? { workspaceId } : {}) },
    });
  }

  async getActiveIds(): Promise<string[]> {
    const domains = await Domain.findAll({
      where: { isActive: true },
      attributes: ['id'],
      raw: true,
    });
    return domains.map(d => d.id);
  }
}

export default new DomainRepository();
