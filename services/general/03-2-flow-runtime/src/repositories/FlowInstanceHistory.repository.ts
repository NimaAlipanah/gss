import { Op } from 'sequelize';
import { FlowInstanceHistory, FlowInstanceHistoryAttributes, FlowInstanceHistoryCreationAttributes } from '../models/index.js';

export class FlowInstanceHistoryRepository {
  async findByInstanceId(instanceId: string, limit = 50): Promise<FlowInstanceHistory[]> {
    return FlowInstanceHistory.findAll({
      where: { instanceId },
      order: [['createdAt', 'DESC']],
      limit,
    });
  }

  /** تاریخچهٔ چند نمونه؛ برای گزارش محدوده به‌صورت تکه‌تکه تا حجم کوئری کنترل شود. */
  async findByInstanceIds(instanceIds: string[]): Promise<FlowInstanceHistory[]> {
    if (!instanceIds.length) return [];
    const CHUNK = 200;
    const out: FlowInstanceHistory[] = [];
    for (let i = 0; i < instanceIds.length; i += CHUNK) {
      const chunk = instanceIds.slice(i, i + CHUNK);
      const rows = await FlowInstanceHistory.findAll({
        where: { instanceId: { [Op.in]: chunk } },
        order: [
          ['instanceId', 'ASC'],
          ['createdAt', 'ASC'],
        ],
      });
      out.push(...rows);
    }
    return out;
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
