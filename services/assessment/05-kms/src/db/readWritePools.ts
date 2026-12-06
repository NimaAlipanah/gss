import { Pool, type PoolConfig } from "pg";

function cfg(url: string): PoolConfig {
  return { connectionString: url, max: 10, idleTimeoutMillis: 30_000 };
}

const readUrl = (process.env.KMS_DATABASE_READ_URL || process.env.DATABASE_URL || "").trim();
const writeUrl = (process.env.KMS_DATABASE_WRITE_URL || process.env.DATABASE_URL || "").trim();

if (!readUrl || !writeUrl) {
  throw new Error(
    "KMS_DATABASE_READ_URL and KMS_DATABASE_WRITE_URL are required (or DATABASE_URL for both)"
  );
}

/** Two SEPARATE pools — mutations only via write; queries via read. */
export const readWritePools = {
  read: new Pool(cfg(readUrl)),
  write: new Pool(cfg(writeUrl)),
};

export async function queryRead<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await readWritePools.read.query(sql, params);
  return r.rows as T[];
}

export async function queryWrite<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await readWritePools.write.query(sql, params);
  return r.rows as T[];
}
