import { Pool, type PoolConfig } from "pg";

function cfg(url: string): PoolConfig {
  return { connectionString: url, max: 10, idleTimeoutMillis: 30_000 };
}

/** Two SEPARATE pools — mutations only via write; queries via read.
 *  Lazy init: unit tests import store modules without a DB and must not throw at import. */
let pools: { read: Pool; write: Pool } | null = null;

function getPools(): { read: Pool; write: Pool } {
  if (!pools) {
    const readUrl = (process.env.KMS_DATABASE_READ_URL || process.env.DATABASE_URL || "").trim();
    const writeUrl = (process.env.KMS_DATABASE_WRITE_URL || process.env.DATABASE_URL || "").trim();
    if (!readUrl || !writeUrl) {
      throw new Error(
        "KMS_DATABASE_READ_URL and KMS_DATABASE_WRITE_URL are required (or DATABASE_URL for both)"
      );
    }
    pools = { read: new Pool(cfg(readUrl)), write: new Pool(cfg(writeUrl)) };
  }
  return pools;
}

export const readWritePools = new Proxy({} as { read: Pool; write: Pool }, {
  get(_t, prop, recv) {
    return Reflect.get(getPools(), prop, recv);
  },
});

export async function queryRead<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await getPools().read.query(sql, params);
  return r.rows as T[];
}

export async function queryWrite<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await getPools().write.query(sql, params);
  return r.rows as T[];
}
