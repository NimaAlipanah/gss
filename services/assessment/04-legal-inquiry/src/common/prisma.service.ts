import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { ensurePgTrgmIndex } from "../lib/trgmIndex";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger(PrismaService.name);
  private trgmReady = false;

  isTrgmReady(): boolean {
    return this.trgmReady;
  }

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
    const trgm = await ensurePgTrgmIndex((sql) => this.$executeRawUnsafe(sql));
    if (trgm.ok) {
      this.trgmReady = true;
      this.logger.log("pg_trgm GIN index ready (inquiries_search_trgm)");
      return;
    }
    this.trgmReady = false;
    // Do not crash Nest — similar/search fall back to non-trgm paths with meta.degraded.
    this.logger.error(
      `pg_trgm unavailable stage=${trgm.stage} code=${trgm.code ?? "n/a"}: ${trgm.message}. ` +
        `FAQ similar stays in-memory Jaccard; list q uses Prisma contains (no GIN). ` +
        `Ops: psql -d campaign_lims -f databases/assessment/04-legal-inquiry/08-pg-trgm.sql`,
    );
  }
}
