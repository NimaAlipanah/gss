import { Workspace, WorkspaceCreationAttributes } from '../models/index.js';

export class WorkspaceRepository {
  async findAll() {
    return Workspace.findAll({
      where: { isActive: true },
      order: [['isDefault', 'DESC'], ['name', 'ASC']],
    });
  }

  async findById(id: string) {
    return Workspace.findByPk(id);
  }

  async findDefault() {
    return Workspace.findOne({
      where: { isDefault: true, isActive: true },
      order: [['updatedAt', 'DESC']],
    });
  }

  async create(data: WorkspaceCreationAttributes) {
    return Workspace.create(data);
  }
}

export default new WorkspaceRepository();
