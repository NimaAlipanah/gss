import '../loadEnv.js';
import { Pool, type PoolConfig, type QueryResultRow } from 'pg';

export type InternshipDbMode = 'split';

export type ResolvedInternshipDb = {
  mode: InternshipDbMode;
  read: PoolConfig;
  write: PoolConfig;
};

const READ_STATEMENT = /^(select|with|show|explain|values|table)\b/i;
const ROW_LOCK = /\bfor\s+(?:no\s+key\s+update|update|key\s+share|share)\b/i;
const WRITING_KEYWORD = /\b(?:insert|update|delete|merge)\b/i;

function stripSqlComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');
}

/** True when the statement must use the write login. Unknown SQL is treated as a write. */
export function statementUsesWriteConnection(sql: string): boolean {
  const stripped = stripSqlComments(sql).trim();
  if (!READ_STATEMENT.test(stripped)) return true;
  if (ROW_LOCK.test(stripped)) return true;
  if (/^(?:with|explain)\b/i.test(stripped) && WRITING_KEYWORD.test(stripped)) return true;
  return false;
}

/**
 * Read and write URLs are both required in every environment.
 * Identical URLs and legacy INTERNSHIP_DATABASE_URL / INTERNSHIP_DB_* are rejected.
 */
export function resolveInternshipDbConfig(
  env: NodeJS.ProcessEnv = process.env,
): ResolvedInternshipDb {
  const readUrl = (env.INTERNSHIP_DATABASE_READ_URL || '').trim();
  const writeUrl = (env.INTERNSHIP_DATABASE_WRITE_URL || '').trim();

  if (!readUrl || !writeUrl) {
    throw new Error(
      'INTERNSHIP_DATABASE_READ_URL and INTERNSHIP_DATABASE_WRITE_URL are both required',
    );
  }
  if (readUrl === writeUrl) {
    throw new Error(
      'INTERNSHIP_DATABASE_READ_URL and INTERNSHIP_DATABASE_WRITE_URL must be different connections',
    );
  }
  return {
    mode: 'split',
    read: { connectionString: readUrl },
    write: { connectionString: writeUrl },
  };
}

const resolved = resolveInternshipDbConfig();

/** Write login. Transactions and `pool.connect()` use this pool. */
export const writePool = new Pool(resolved.write);

/** Read login. Always a separate pool from the write login. */
export const readPool = new Pool(resolved.read);

/** Write pool. Existing `pool.connect()` call sites stay on the write login. */
export const pool = writePool;

console.log(`[internship] database connections: ${resolved.mode}`);

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
) {
  const target = statementUsesWriteConnection(text) ? writePool : readPool;
  return target.query<T>(text, params);
}

export async function endInternshipPools(): Promise<void> {
  await Promise.all([writePool.end(), readPool.end()]);
}
