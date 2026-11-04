import { FlowInstanceHistory, FlowInstanceHistoryAttributes, FlowInstanceHistoryCreationAttributes } from '../models/index.js';

export class FlowInstanceHistoryRepository {
  async findByInstanceId(instanceId: string, limit = 50): Promise<FlowInstanceHistory[]> {
    return FlowInstanceHistory.findAll({
      where: { instanceId },
      order: [['createdAt', 'DESC']],
      limit,
    });
  }

  async create(data: FlowInstanceHistoryCreationAttributes): Promise<FlowInstanceHistory> {
    return FlowInstanceHistory.create(data);
  }

  async createMany(data: FlowInstanceHistoryCreationAttributes[]): Promise<FlowInstanceHistory[]> {
    return FlowInstanceHistory.bulkCreate(data);
  }

  async findLastByInstance(instanceId: string): Promise<FlowInstanceHistory | null> {
    return FlowInstanceHistory.findOne({
      where: { instanceId },
      order: [['createdAt', 'DESC']],
    });
  }

  async findByAction(instanceId: string, action: string): Promise<FlowInstanceHistory[]> {
    return FlowInstanceHistory.findAll({
      where: { instanceId, action },
      order: [['createdAt', 'DESC']],
    });
  }
}

export default new FlowInstanceHistoryRepository();
