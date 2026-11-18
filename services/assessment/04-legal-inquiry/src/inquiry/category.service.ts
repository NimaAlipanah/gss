import { Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";
import { AuditService } from "../common/audit.service";
import { DomainError } from "../common/errors";
import { AuthUser, RequestMeta } from "../common/request";

@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async tree() {
    const rows = await this.prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
    return rows;
  }

  async create(user: AuthUser, input: { name: string; parentId?: string | null; isActive?: boolean; sortOrder?: number }, meta: RequestMeta = {}) {
    this.assertExpert(user);
    if (input.parentId) {
      const parent = await this.prisma.category.findUnique({ where: { id: input.parentId } });
      if (!parent) throw new DomainError("دسته والد یافت نشد", 400, "CATEGORY");
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.category.create({
        data: {
          id: `cat_${Date.now().toString(36)}`,
          name: input.name,
          parentId: input.parentId ?? null,
          isActive: input.isActive ?? true,
          sortOrder: input.sortOrder ?? 0,
        },
      });
      await this.audit.record(tx, {
        actionType: "CATEGORY_CREATE",
        userId: user.id,
        entity: "Category",
        entityId: row.id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { name: row.name, parentId: row.parentId, isActive: row.isActive },
      });
      return row;
    });
  }

  async update(user: AuthUser, id: string, input: { name?: string; isActive?: boolean; sortOrder?: number; parentId?: string | null }, meta: RequestMeta = {}) {
    this.assertExpert(user);
    const row = await this.prisma.category.findUnique({ where: { id } });
    if (!row) throw new DomainError("دسته‌بندی یافت نشد", 404, "NOT_FOUND");
    if (row.code && input.parentId) throw new DomainError("دسته ریشه قابل جابه‌جایی نیست", 400, "CATEGORY");
    const nextActive = input.isActive ?? row.isActive;
    const actionType = row.isActive && nextActive === false ? "CATEGORY_DEACTIVATE" : "CATEGORY_UPDATE";
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: {
          name: input.name ?? row.name,
          isActive: nextActive,
          sortOrder: input.sortOrder ?? row.sortOrder,
          parentId: input.parentId === undefined ? row.parentId : input.parentId,
        },
      });
      await this.audit.record(tx, {
        actionType,
        userId: user.id,
        entity: "Category",
        entityId: id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: {
          name: updated.name,
          isActive: updated.isActive,
          prevIsActive: row.isActive,
          parentId: updated.parentId,
        },
      });
      return updated;
    });
  }

  async remove(user: AuthUser, id: string, meta: RequestMeta = {}) {
    this.assertExpert(user);
    const row = await this.prisma.category.findUnique({ where: { id }, include: { children: true } });
    if (!row) throw new DomainError("دسته‌بندی یافت نشد", 404, "NOT_FOUND");
    if (row.code) throw new DomainError("دسته‌های اصلی سامانه قابل حذف نیستند", 400, "CATEGORY");
    if (row.children.length) throw new DomainError("ابتدا زیر‌دسته‌ها را حذف کنید", 400, "CATEGORY");
    const used = await this.prisma.inquiry.count({
      where: { categoryId: id, status: { notIn: ["REJECTED", "EXPIRED"] } },
    });
    if (used > 0) throw new DomainError("حذف دسته‌بندی در صورت وجود استعلام فعال مرتبط ممنوع است", 409, "CATEGORY_IN_USE");
    return this.prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await this.audit.record(tx, {
        actionType: "CATEGORY_DELETE",
        userId: user.id,
        entity: "Category",
        entityId: id,
        ip: meta.ip,
        correlationId: meta.correlationId,
        payload: { name: row.name, parentId: row.parentId },
      });
      return { id, deleted: true };
    });
  }

  private assertExpert(user: AuthUser) {
    if (user.role !== "LEGAL_EXPERT") throw new DomainError("مدیریت دسته‌بندی با کارشناس حقوقی است", 403, "FORBIDDEN");
  }
}
