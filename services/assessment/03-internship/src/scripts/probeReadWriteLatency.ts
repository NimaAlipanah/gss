/**
 * One-shot latency + capability probe for read/write pools (no secrets printed).
 * Usage: npx tsx src/scripts/probeReadWriteLatency.ts
 */
import {
  readPool,
  writePool,
  query,
  statementUsesWriteConnection,
  resolveInternshipDbConfig,
} from '../db/readWritePools.js';

function redact(cs: string | undefined) {
  const raw = String(cs || '').trim();
  try {
    const u = new URL(raw);
    return {
      host: u.hostname,
      port: u.port || '5432',
      db: u.pathname.replace(/^\//, ''),
      user: u.username,
    };
  } catch {
    return { host: '?', port: '?', db: '?', user: '?' };
  }
}

async function time<T>(label: string, fn: () => Promise<T>) {
  const t0 = performance.now();
  try {
    const out = await fn();
    return { label, ms: Number((performance.now() - t0).toFixed(1)), ok: true as const, out };
  } catch (e) {
    return {
      label,
      ms: Number((performance.now() - t0).toFixed(1)),
      ok: false as const,
      err: String((e as Error)?.message || e),
    };
  }
}

const cfg = resolveInternshipDbConfig();
const readCs = String(
  (readPool as { options?: { connectionString?: string } }).options?.connectionString ||
    process.env.INTERNSHIP_DATABASE_READ_URL ||
    '',
);
const writeCs = String(
  (writePool as { options?: { connectionString?: string } }).options?.connectionString ||
    process.env.INTERNSHIP_DATABASE_WRITE_URL ||
    '',
);
const readMeta = redact(readCs);
const writeMeta = redact(writeCs);

console.log(
  JSON.stringify(
    {
      mode: cfg.mode,
      poolsAreSameObject: readPool === writePool,
      read: readMeta,
      write: writeMeta,
      sameEndpoint:
        readMeta.host === writeMeta.host &&
        readMeta.port === writeMeta.port &&
        readMeta.db === writeMeta.db,
      sameUser: readMeta.user === writeMeta.user,
      routing: {
        selectUsesWrite: statementUsesWriteConnection('SELECT 1'),
        insertUsesWrite: statementUsesWriteConnection('INSERT INTO t (id) VALUES (1)'),
        updateUsesWrite: statementUsesWriteConnection('UPDATE t SET id = 1'),
        deleteUsesWrite: statementUsesWriteConnection('DELETE FROM t'),
        createUsesWrite: statementUsesWriteConnection('CREATE TABLE IF NOT EXISTS t(id int)'),
        forUpdateUsesWrite: statementUsesWriteConnection('SELECT * FROM t FOR UPDATE'),
        withInsertUsesWrite: statementUsesWriteConnection(
          'WITH x AS (SELECT 1 AS id) INSERT INTO t SELECT * FROM x',
        ),
      },
    },
    null,
    2,
  ),
);

const identitySql =
  'SELECT current_user AS u, current_database() AS db, pg_is_in_recovery() AS standby';

const results: Array<Record<string, unknown>> = [];
for (let i = 0; i < 3; i += 1) {
  const w = await time('write.ping', () => writePool.query(identitySql));
  const r = await time('read.ping', () => readPool.query(identitySql));
  results.push({
    i,
    writeMs: w.ms,
    writeOk: w.ok,
    writeUser: w.ok ? (w.out as { rows: Array<{ u: string }> }).rows[0]?.u : undefined,
    writeStandby: w.ok
      ? (w.out as { rows: Array<{ standby: boolean }> }).rows[0]?.standby
      : undefined,
    writeErr: !w.ok ? w.err : undefined,
    readMs: r.ms,
    readOk: r.ok,
    readUser: r.ok ? (r.out as { rows: Array<{ u: string }> }).rows[0]?.u : undefined,
    readStandby: r.ok
      ? (r.out as { rows: Array<{ standby: boolean }> }).rows[0]?.standby
      : undefined,
    readErr: !r.ok ? r.err : undefined,
  });
}

const writeDml = await time('write.DML', async () => {
  await writePool.query('CREATE TEMP TABLE IF NOT EXISTS _rw_probe_w(id int)');
  await writePool.query('TRUNCATE _rw_probe_w');
  await writePool.query('INSERT INTO _rw_probe_w(id) VALUES (1)');
  const c = await writePool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM _rw_probe_w');
  return c.rows[0]?.n;
});

const readDml = await time('read.DML', async () => {
  await readPool.query('CREATE TEMP TABLE IF NOT EXISTS _rw_probe_r(id int)');
  await readPool.query('INSERT INTO _rw_probe_r(id) VALUES (1)');
  return true;
});

const routerSelect = await time('router.SELECT_launch_like', () =>
  query(
    `SELECT config_data FROM internship.app_config
     WHERE config_key = $1 AND is_active = true LIMIT 1`,
    ['hq_internship_launch_phases'],
  ),
);

const routerInsert = await time('router.INSERT_uses_write', () =>
  query('INSERT INTO internship.app_config (config_key, config_data, description, is_active) VALUES ($1, $2::jsonb, $3, true) ON CONFLICT (config_key) DO NOTHING', [
    '__rw_probe_should_not_persist__',
    '{}',
    'probe',
  ]),
);

// cleanup probe row via write
await writePool
  .query(`DELETE FROM internship.app_config WHERE config_key = $1`, ['__rw_probe_should_not_persist__'])
  .catch(() => undefined);

const tx = await time('write.transaction_pool.connect', async () => {
  const client = await writePool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT 1');
    await client.query('ROLLBACK');
    return true;
  } finally {
    client.release();
  }
});

console.log(
  JSON.stringify(
    {
      pingRounds: results,
      writeDml: {
        ms: writeDml.ms,
        ok: writeDml.ok,
        n: writeDml.ok ? writeDml.out : undefined,
        err: !writeDml.ok ? writeDml.err : undefined,
      },
      readDml: {
        ms: readDml.ms,
        ok: readDml.ok,
        note: readDml.ok
          ? 'Read login CAN write — not a true readonly role (same issue class as soft split)'
          : 'Read login cannot write (expected for real internship_read)',
        err: !readDml.ok ? readDml.err : undefined,
      },
      router: {
        selectLaunchLike: {
          ms: routerSelect.ms,
          ok: routerSelect.ok,
          err: !routerSelect.ok ? routerSelect.err : undefined,
        },
        insertRouted: {
          ms: routerInsert.ms,
          ok: routerInsert.ok,
          err: !routerInsert.ok ? routerInsert.err : undefined,
        },
      },
      writeTransaction: {
        ms: tx.ms,
        ok: tx.ok,
        err: !tx.ok ? tx.err : undefined,
      },
      verdict: {
        writePoolHealthy: results.every((x) => x.writeOk) && writeDml.ok && tx.ok,
        readPoolHealthy: results.every((x) => x.readOk),
        writeNotStandby: results.every((x) => x.writeStandby === false || x.writeStandby == null),
      },
    },
    null,
    2,
  ),
);

await Promise.all([writePool.end(), readPool !== writePool ? readPool.end() : Promise.resolve()]);
