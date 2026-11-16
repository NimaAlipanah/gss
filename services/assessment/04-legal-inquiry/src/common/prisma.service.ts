import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    await this.$connect();
    // اسکیمای جداول از ?schema=lims در DATABASE_URL می‌آید (الگوی product-database).
    await this.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS lims`);
    await this.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION lims_forbid_audit_change() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'audit log is immutable (BRR-04)';
      END $$ LANGUAGE plpgsql;
    `);
    await this.$executeRawUnsafe(`DROP TRIGGER IF EXISTS audit_immutable ON audit_logs`);
    await this.$executeRawUnsafe(`
      CREATE TRIGGER audit_immutable
      BEFORE UPDATE OR DELETE ON audit_logs
      FOR EACH ROW EXECUTE FUNCTION lims_forbid_audit_change()
    `);
    try {
      await this.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
      await this.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS inquiries_search_trgm
        ON inquiries USING gin ("searchText" gin_trgm_ops)
      `);
    } catch (error) {
      this.logger.warn(`ایندکس جستجوی فارسی نصب نشد: ${(error as Error).message}`);
    }
  }
}
