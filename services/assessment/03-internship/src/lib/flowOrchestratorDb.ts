import pg from 'pg';

let pool: pg.Pool | null = null;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/**
 * اتصال مستقیم به DB فلو — فقط از FLOW_ORCHESTRATOR_DB_* (جدا از INTERNSHIP_DB_*).
 * در پروداکشن host/کرِدِنشال می‌تواند سرور دیگری باشد؛ نباید از env دیتابیس سامانه fallback شود.
 */
function flowOrchestratorPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({
      host: str(process.env.FLOW_ORCHESTRATOR_DB_HOST) || 'localhost',
      port: Number.parseInt(str(process.env.FLOW_ORCHESTRATOR_DB_PORT) || '5432', 10),
      database: str(process.env.FLOW_ORCHESTRATOR_DB_NAME) || 'flow_orchestrator',
      user: str(process.env.FLOW_ORCHESTRATOR_DB_USER) || 'postgres',
      password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD ?? 'postgres',
      max: 3,
      idleTimeoutMillis: 30_000,
    });
  }
  return pool;
}

export async function queryFlowOrchestrator<T extends pg.QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<pg.QueryResult<T>> {
  return flowOrchestratorPool().query<T>(text, params);
}
