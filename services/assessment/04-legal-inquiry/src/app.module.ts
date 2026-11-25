import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { PrismaService } from "./common/prisma.service";
import { CryptoService } from "./common/crypto.service";
import { AuditService } from "./common/audit.service";
import { HttpFilter } from "./common/http.filter";
import { AuthGuard, RolesGuard } from "./common/guards";
import { SettingsService } from "./settings/settings.service";
import { AuthService } from "./auth/auth.service";
import { AuthController } from "./auth/auth.controller";
import { NotificationService } from "./notification/notification.service";
import { FileService } from "./files/file.service";
import { InquiryService } from "./inquiry/inquiry.service";
import { CommentService } from "./inquiry/comment.service";
import { CategoryService } from "./inquiry/category.service";
import { InquiryController } from "./inquiry/inquiry.controller";
import { ReportService } from "./report/report.service";
import { ReportController } from "./report/report.controller";
import { AdminController } from "./admin/admin.controller";
import { RoleAssignService } from "./admin/roleAssign.service";
import { ReconcileService } from "./admin/reconcile.service";
import { SlaService } from "./sla/sla.service";
import { FlowCallbacksController } from "./flow/flow-callbacks.controller";
import { FlowCatalogController } from "./flow/flow-catalog.controller";
import { FlowCallbackGate } from "./lib/flowCallbackGate";

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || "dev-only-change-me-lims-jwt-secret-32b",
      signOptions: { expiresIn: "12h" },
    }),
  ],
  controllers: [AuthController, InquiryController, ReportController, AdminController, FlowCallbacksController, FlowCatalogController],
  providers: [
    PrismaService,
    CryptoService,
    AuditService,
    SettingsService,
    AuthService,
    NotificationService,
    FileService,
    InquiryService,
    CommentService,
    CategoryService,
    ReportService,
    SlaService,
    RoleAssignService,
    ReconcileService,
    FlowCallbackGate,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: HttpFilter },
  ],
})
export class AppModule {}
