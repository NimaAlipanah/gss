import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { getLimsFlowCatalog, reviewStagesForFlowRole, iamRoleToFlowRoleFromCatalog } from "../lib/flowSpecCatalog";
import { AuthGuard } from "../common/guards";

/**
 * کاتالوگ فلو منتشرشده — مثل /flow-catalog کارورزی.
 * منبع حقیقت = flow-runtime (seed در flow_orchestrator)، نه فایل‌های محلی.
 * هویت مستقیماً از هدرهای Gateway (خواندنی بدون ازGateway-بودن سختگیرانه).
 */
@UseGuards(AuthGuard)
@Controller("api")
export class FlowCatalogController {
  @Get("flow-catalog")
  async catalog(@Req() req: Request) {
    const catalog = await getLimsFlowCatalog();
    const headerRoles = String(req.headers["x-user-roles"] ?? "")
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);
    const activeRole = String(req.headers["x-active-role"] ?? "").trim() || headerRoles[0] || null;
    const flowRole = iamRoleToFlowRoleFromCatalog(catalog, activeRole);
    return {
      ok: true,
      data: {
        ...catalog,
        myReviewStages: reviewStagesForFlowRole(catalog, flowRole),
      },
    };
  }
}
