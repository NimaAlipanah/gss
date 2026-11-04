import { Op, WhereOptions } from 'sequelize';
import { FlowInstance, FlowInstanceAttributes, FlowInstanceCreationAttributes, FlowInstanceStatus, TaskInstance, FlowInstanceHistory, FlowSpec } from '../models/index.js';
import sequelize from '../db/sequelize.js';

export interface FlowInstanceFilterOptions {
  workspaceId?: string;
  flowKey?: string;
  /** اگر چند کلید فلو لازم است (مثلاً چهار فلو پیش‌ثبت‌نام) */
  flowKeysIn?: string[];
  subjectType?: string;
  subjectId?: string;
  /** تطبیق دقیق subject_id (برای ظرفیت مدرسه) */
  subjectIdExact?: string;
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
    const {
      workspaceId,
      flowKey,
      flowKeysIn,
      subjectType,
      subjectId,
      subjectIdExact,
      status,
      orgId,
      regionId,
      districtId,
      page = 1,
      limit = 20,
    } = options;
    const offset = (page - 1) * limit;
    const effectiveLimit = Math.min(limit, 100);

    const where: WhereOptions<FlowInstanceAttributes> = {};
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }
    if (flowKeysIn && flowKeysIn.length > 0) {
      where.flowKey = { [Op.in]: flowKeysIn };
    } else if (flowKey) {
      where.flowKey = flowKey;
    }
    if (subjectType) where.subjectType = subjectType;
    if (subjectIdExact) where.subjectId = subjectIdExact;
    else if (subjectId) where.subjectId = subjectId;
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

  async findBySubject(
    subjectType: string,
    subjectId: string,
    flowKey: string | undefined,
    status: FlowInstanceStatus | undefined,
    workspaceId: string,
  ): Promise<FlowInstance[]> {
    const where: WhereOptions<FlowInstanceAttributes> = {
      workspaceId,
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

  async findActiveBySubject(
    subjectType: string,
    subjectId: string,
    flowKey: string,
    workspaceId: string,
  ): Promise<FlowInstance | null> {
    return FlowInstance.findOne({
      where: {
        workspaceId,
        flowKey,
        subjectType,
        subjectId,
        status: 'ACTIVE',
      },
    });
  }

  /**
   * پیش‌ثبت‌نام: به‌ازای هر فرزند subjectId به صورت `g{rowIdوالد}s{کدملی}` ذخیره می‌شود؛
   * رکوردهای قدیمی فقط با subjectId = rowId والد هم پوشش داده می‌شوند.
   */
  /**
   * کارتابل ظرفیت مدارس (همان دامنهٔ پیش‌ثبت‌نام): فیلتر بر اساس نود جاری و محدودهٔ سازمانی.
   */
  async findPreRegistrationCapacityInbox(params: {
    workspaceId: string;
    lane: 'EDUCATION' | 'PARTICIPATION' | 'PLANNING';
    reviewerScopePath: string;
  }): Promise<FlowInstance[]> {
    const { workspaceId, lane, reviewerScopePath } = params;
    const flowKey = 'pre_registration.capacity_request_v1';
    const nodeByLane: Record<string, string> = {
      EDUCATION: 'district_education_review',
      PARTICIPATION: 'district_participation_review',
      PLANNING: 'district_planning_finalize',
    };
    const where: WhereOptions<FlowInstanceAttributes> = {
      workspaceId,
      flowKey,
      status: 'ACTIVE',
      currentNode: nodeByLane[lane],
    };
    if (lane === 'PLANNING') {
      where.districtId = reviewerScopePath;
    } else {
      where.regionId = reviewerScopePath;
    }
    return FlowInstance.findAll({
      where,
      order: [['updatedAt', 'DESC']],
      limit: 500,
    });
  }

  /**
   * گزارش وضعیت ظرفیت مدارس در محدودهٔ منطقه (regionId) یا استان (districtId روی نمونهٔ فلو).
   * همهٔ نودها و وضعیت‌های غیر لغوشده (مشابه دید کلی مرکز آزمون).
   */
  async findPreRegistrationCapacityScopeReport(params: {
    workspaceId: string;
    lane: 'EDUCATION' | 'PARTICIPATION' | 'PLANNING';
    reviewerScopePath: string;
  }): Promise<FlowInstance[]> {
    const { workspaceId, lane, reviewerScopePath } = params;
    const flowKey = 'pre_registration.capacity_request_v1';
    const where: WhereOptions<FlowInstanceAttributes> = {
      workspaceId,
      flowKey,
      status: { [Op.ne]: 'CANCELLED' },
    };
    if (lane === 'PLANNING') {
      where.districtId = reviewerScopePath;
    } else {
      where.regionId = reviewerScopePath;
    }
    return FlowInstance.findAll({
      where,
      order: [['updatedAt', 'DESC']],
      limit: 1500,
    });
  }

  async findForGuardianStudentPreReg(
    guardianRowId: string,
    flowKeys: string[],
    workspaceId: string,
  ): Promise<FlowInstance[]> {
    const gid = String(guardianRowId).trim();
    if (!gid) return [];
    const prefix = `g${gid}s`;
    const flowWhere =
      flowKeys.length === 0
        ? { [Op.like]: 'pre_registration.%' }
        : flowKeys.length === 1
          ? flowKeys[0]
          : { [Op.in]: flowKeys };
    return FlowInstance.findAll({
      where: {
        workspaceId,
        subjectType: 'GUARDIAN',
        flowKey: flowWhere,
        [Op.or]: [{ subjectId: gid }, { subjectId: { [Op.like]: `${prefix}%` } }],
      },
      order: [['createdAt', 'DESC']],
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

  /**
   * حذف فیزیکی نمونهٔ فلو (task_instances و history با CASCADE در DB).
   * فقط برای فراخوانی داخلی سرویس‌های مورد اعتماد (ستاد پیش‌ثبت‌نام).
   */
  async hardDeleteById(id: string): Promise<boolean> {
    const n = await FlowInstance.destroy({ where: { id } });
    return n > 0;
  }
}

export default new FlowInstanceRepository();
