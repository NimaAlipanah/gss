import { Controller, Get, Header, Param, Query, Res } from "@nestjs/common";
import { Response } from "express";
import { ReportService } from "./report.service";
import { AuthUser, CurrentUser } from "../common/request";

@Controller("api")
export class ReportController {
  constructor(private readonly reports: ReportService) {}

  @Get("dashboard")
  dashboard(@CurrentUser() user: AuthUser) {
    return this.reports.dashboard(user);
  }

  /** نقشهٔ استان‌ها — فقط مدیرکل؛ قبل از :code تا Nest اشتباه نگیرد. */
  @Get("reports/province-map")
  provinceMap(@CurrentUser() user: AuthUser, @Query("year") year?: string) {
    return this.reports.provinceMap(user, year);
  }

  @Get("reports/:code")
  run(@CurrentUser() user: AuthUser, @Param("code") code: string, @Query() query: Record<string, string>) {
    return this.reports.run(user, code, query);
  }

  @Get("reports/:code/export")
  async export(
    @CurrentUser() user: AuthUser,
    @Param("code") code: string,
    @Query() query: Record<string, string>,
    @Res() res: Response,
  ) {
    const format = query.format === "xlsx" ? "xlsx" : "csv";
    const file = await this.reports.export(user, code, format, query);
    res.setHeader("Content-Type", file.type);
    res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
    if (file.truncated) res.setHeader("X-Export-Truncated", "true");
    res.send(file.buffer);
  }
}

void Header;
