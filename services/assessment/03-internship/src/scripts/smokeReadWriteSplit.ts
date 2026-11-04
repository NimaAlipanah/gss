/**
 * Live smoke: split Read/Write roles on local Postgres.
 * Creates temporary logins, verifies SELECT on read / DML on write / fail-closed write via read.
 *
 * Usage (from services/assessment/03-internship):
 *   npx tsx src/scripts/smokeReadWriteSplit.ts
 */
import pg from 'pg';

const HOST = process.env.INTERNSHIP_SMOKE_DB_HOST || '127.0.0.1';
const PORT = Number(process.env.INTERNSHIP_SMOKE_DB_PORT || '5432');
const DB = process.env.INTERNSHIP_SMOKE_DB_NAME || 'internship';
const ADMIN_USER = process.env.INTERNSHIP_SMOKE_ADMIN_USER || 'postgres';
const ADMIN_PASS = process.env.INTERNSHIP_SMOKE_ADMIN_PASSWORD || 'postgres';

const READ_USER = 'internship_smoke_read';
const WRITE_USER = 'internship_smoke_write';
const READ_PASS = 'smoke_read_pass';
const WRITE_PASS = 'smoke_write_pass';
const MARKER = `smoke_rw_${Date.now()}`;

function adminClient() {
  return new pg.Client({
    host: HOST,
    port: PORT,
    user: ADMIN_USER,
    password: ADMIN_PASS,
    database: DB,
  });
}

async function setupRoles(admin: pg.Client): Promise<void> {
  await admin.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${READ_USER}') THEN
        CREATE ROLE ${READ_USER} LOGIN PASSWORD '${READ_PASS}';
      ELSE
        ALTER ROLE ${READ_USER} WITH LOGIN PASSWORD '${READ_PASS}';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${WRITE_USER}') THEN
        CREATE ROLE ${WRITE_USER} LOGIN PASSWORD '${WRITE_PASS}';
      ELSE
        ALTER ROLE ${WRITE_USER} WITH LOGIN PASSWORD '${WRITE_PASS}';
      END IF;
    END $$;
  `);

  await admin.query(`GRANT CONNECT ON DATABASE ${DB} TO ${READ_USER}, ${WRITE_USER}`);
  await admin.query(`CREATE SCHEMA IF NOT EXISTS internship`);
  await admin.query(`GRANT USAGE ON SCHEMA internship TO ${READ_USER}, ${WRITE_USER}`);
  await admin.query(`GRANT SELECT ON ALL TABLES IN SCHEMA internship TO ${READ_USER}`);
  await admin.query(`GRANT SELECT ON ALL SEQUENCES IN SCHEMA internship TO ${READ_USER}`);
  await admin.query(`
    ALTER DEFAULT PRIVILEGES IN SCHEMA internship
      GRANT SELECT ON TABLES TO ${READ_USER}
  `);

  await admin.query(`
    GRANT USAGE, CREATE ON SCHEMA internship TO ${WRITE_USER};
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA internship TO ${WRITE_USER};
    GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA internship TO ${WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA internship
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA internship
      GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO ${WRITE_USER};
  `);

  await admin.query(`
    CREATE TABLE IF NOT EXISTS internship._smoke_read_write (
      id TEXT PRIMARY KEY,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    GRANT SELECT ON internship._smoke_read_write TO ${READ_USER};
    GRANT SELECT, INSERT, UPDATE, DELETE ON internship._smoke_read_write TO ${WRITE_USER};
  `);
}

async function cleanupRoles(admin: pg.Client): Promise<void> {
  await admin.query(`DROP TABLE IF EXISTS internship._smoke_read_write`);
  await admin.query(`REASSIGN OWNED BY ${READ_USER} TO ${ADMIN_USER}`).catch(() => undefined);
  await admin.query(`DROP OWNED BY ${READ_USER}`).catch(() => undefined);
  await admin.query(`REASSIGN OWNED BY ${WRITE_USER} TO ${ADMIN_USER}`).catch(() => undefined);
  await admin.query(`DROP OWNED BY ${WRITE_USER}`).catch(() => undefined);
  await admin.query(`DROP ROLE IF EXISTS ${READ_USER}`);
  await admin.query(`DROP ROLE IF EXISTS ${WRITE_USER}`);
}

async function assertReadCannotWrite(): Promise<void> {
  const read = new pg.Client({
    host: HOST,
    port: PORT,
    user: READ_USER,
    password: READ_PASS,
    database: DB,
  });
  await read.connect();
  try {
    await read.query(`SELECT 1 FROM internship._smoke_read_write LIMIT 1`);
    let denied = false;
    try {
      await read.query(
        `INSERT INTO internship._smoke_read_write (id, note) VALUES ($1, 'should-fail')`,
        [`${MARKER}_denied`],
      );
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
      denied = code === '42501'; // insufficient_privilege
      if (!denied) throw err;
    }
    if (!denied) {
      throw new Error('expected read role INSERT to fail with 42501');
    }
  } finally {
    await read.end();
  }
}

async function runRoutedQueries(): Promise<void> {
  process.env.INTERNSHIP_DATABASE_READ_URL = `postgresql://${READ_USER}:${READ_PASS}@${HOST}:${PORT}/${DB}`;
  process.env.INTERNSHIP_DATABASE_WRITE_URL = `postgresql://${WRITE_USER}:${WRITE_PASS}@${HOST}:${PORT}/${DB}`;
  delete process.env.INTERNSHIP_DATABASE_URL;
  delete process.env.INTERNSHIP_DB_HOST;
  delete process.env.INTERNSHIP_DB_USER;
  delete process.env.INTERNSHIP_DB_PASSWORD;
  delete process.env.INTERNSHIP_DB_NAME;

  const mod = await import('../db/readWritePools.js');
  if (mod.readPool === mod.writePool) {
    throw new Error('expected split mode (readPool !== writePool)');
  }

  const readWho = await mod.query<{ current_user: string }>(`SELECT current_user`);
  if (readWho.rows[0]?.current_user !== READ_USER) {
    throw new Error(`SELECT routed to ${readWho.rows[0]?.current_user}, expected ${READ_USER}`);
  }

  const inserted = await mod.query<{ id: string }>(
    `INSERT INTO internship._smoke_read_write (id, note) VALUES ($1, $2) RETURNING id`,
    [`${MARKER}_ok`, 'routed-write'],
  );
  if (inserted.rows[0]?.id !== `${MARKER}_ok`) {
    throw new Error('INSERT via query() did not return expected id');
  }
  const writeSession = await mod.writePool.query<{ current_user: string }>(`SELECT current_user`);
  if (writeSession.rows[0]?.current_user !== WRITE_USER) {
    throw new Error(`write pool user ${writeSession.rows[0]?.current_user}, expected ${WRITE_USER}`);
  }

  const row = await mod.query<{ id: string; note: string }>(
    `SELECT id, note FROM internship._smoke_read_write WHERE id = $1`,
    [`${MARKER}_ok`],
  );
  if (row.rows[0]?.note !== 'routed-write') {
    throw new Error('read-after-write via query() failed');
  }

  const client = await mod.pool.connect();
  try {
    const txUser = await client.query<{ current_user: string }>(`SELECT current_user`);
    if (txUser.rows[0]?.current_user !== WRITE_USER) {
      throw new Error('pool.connect() must use write login');
    }
    await client.query('BEGIN');
    await client.query(
      `UPDATE internship._smoke_read_write SET note = $1 WHERE id = $2`,
      ['tx-ok', `${MARKER}_ok`],
    );
    await client.query('COMMIT');
  } finally {
    client.release();
  }

  await mod.endInternshipPools();
  console.log('smokeReadWriteSplit: routed SELECT→read, DML/TX→write, read-deny OK');
}

async function main(): Promise<void> {
  const admin = adminClient();
  await admin.connect();
  try {
    await setupRoles(admin);
    await assertReadCannotWrite();
    await runRoutedQueries();
  } finally {
    try {
      await cleanupRoles(admin);
    } catch (err) {
      console.warn('[smoke] cleanup warning:', err);
    }
    await admin.end();
  }
}

main().catch((err) => {
  console.error('smokeReadWriteSplit FAILED:', err);
  process.exit(1);
});
