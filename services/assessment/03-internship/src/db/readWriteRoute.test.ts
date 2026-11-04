import assert from 'node:assert/strict';

process.env.INTERNSHIP_DATABASE_READ_URL = 'postgresql://reader:p@h:5432/internship';
process.env.INTERNSHIP_DATABASE_WRITE_URL = 'postgresql://writer:p@h:5432/internship';
delete process.env.INTERNSHIP_DATABASE_URL;
delete process.env.INTERNSHIP_DB_HOST;
delete process.env.INTERNSHIP_DB_USER;
delete process.env.INTERNSHIP_DB_PASSWORD;
delete process.env.INTERNSHIP_DB_NAME;
delete process.env.INTERNSHIP_DB_PORT;

const { endInternshipPools, readPool, resolveInternshipDbConfig, statementUsesWriteConnection, writePool } =
  await import('./readWritePools.js');

assert.equal(statementUsesWriteConnection('SELECT 1'), false);
assert.equal(statementUsesWriteConnection('  select * from internship.t'), false);
assert.equal(statementUsesWriteConnection('-- comment\nSELECT 1'), false);
assert.equal(statementUsesWriteConnection('/* comment */ SELECT * FROM t'), false);
assert.equal(statementUsesWriteConnection('WITH src AS (SELECT 1 AS id) SELECT * FROM src'), false);
assert.equal(statementUsesWriteConnection('SHOW search_path'), false);
assert.equal(statementUsesWriteConnection('EXPLAIN SELECT 1'), false);
assert.equal(statementUsesWriteConnection('VALUES (1)'), false);

assert.equal(statementUsesWriteConnection('SELECT * FROM t FOR UPDATE'), true);
assert.equal(statementUsesWriteConnection('SELECT * FROM t FOR SHARE'), true);
assert.equal(statementUsesWriteConnection('SELECT * FROM t FOR NO KEY UPDATE'), true);
assert.equal(statementUsesWriteConnection('SELECT * FROM t FOR KEY SHARE'), true);
assert.equal(
  statementUsesWriteConnection(
    'WITH ins AS (INSERT INTO t (id) VALUES (1) RETURNING id) SELECT * FROM ins',
  ),
  true,
);
assert.equal(
  statementUsesWriteConnection('WITH src AS (SELECT 1 AS id) UPDATE t SET id = src.id FROM src'),
  true,
);
assert.equal(statementUsesWriteConnection('EXPLAIN INSERT INTO t (id) VALUES (1)'), true);
assert.equal(statementUsesWriteConnection('INSERT INTO t (id) VALUES (1)'), true);
assert.equal(statementUsesWriteConnection('UPDATE t SET id = 1'), true);
assert.equal(statementUsesWriteConnection('DELETE FROM t'), true);
assert.equal(statementUsesWriteConnection('CREATE TABLE t (id int)'), true);
assert.equal(statementUsesWriteConnection('CREATE SCHEMA IF NOT EXISTS internship'), true);
assert.equal(statementUsesWriteConnection(''), true);

assert.notEqual(readPool, writePool);

assert.throws(
  () => resolveInternshipDbConfig({}),
  /INTERNSHIP_DATABASE_READ_URL and INTERNSHIP_DATABASE_WRITE_URL are both required/,
);

assert.throws(
  () =>
    resolveInternshipDbConfig({
      NODE_ENV: 'development',
      INTERNSHIP_DB_HOST: 'localhost',
      INTERNSHIP_DB_USER: 'postgres',
      INTERNSHIP_DB_PASSWORD: 'postgres',
      INTERNSHIP_DB_NAME: 'internship',
    }),
  /are both required/,
);

assert.throws(
  () =>
    resolveInternshipDbConfig({
      NODE_ENV: 'production',
      INTERNSHIP_DATABASE_URL: 'postgresql://legacy:p@h:5432/internship',
    }),
  /are both required/,
);

assert.throws(
  () =>
    resolveInternshipDbConfig({
      INTERNSHIP_DATABASE_READ_URL: 'postgresql://reader:p@h:5432/internship',
    }),
  /are both required/,
);

assert.throws(
  () =>
    resolveInternshipDbConfig({
      INTERNSHIP_DATABASE_WRITE_URL: 'postgresql://writer:p@h:5432/internship',
    }),
  /are both required/,
);

assert.throws(
  () =>
    resolveInternshipDbConfig({
      INTERNSHIP_DATABASE_READ_URL: 'postgresql://u:p@h:5432/internship',
      INTERNSHIP_DATABASE_WRITE_URL: '  postgresql://u:p@h:5432/internship  ',
    }),
  /must be different connections/,
);

const split = resolveInternshipDbConfig({
  INTERNSHIP_DATABASE_READ_URL: 'postgresql://reader:p@h:5432/internship',
  INTERNSHIP_DATABASE_WRITE_URL: 'postgresql://writer:p@h:5432/internship',
  INTERNSHIP_DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/internship',
  INTERNSHIP_DB_HOST: 'localhost',
});
assert.equal(split.mode, 'split');
assert.deepEqual(split.read, {
  connectionString: 'postgresql://reader:p@h:5432/internship',
});
assert.deepEqual(split.write, {
  connectionString: 'postgresql://writer:p@h:5432/internship',
});

await endInternshipPools();
console.log('readWriteRoute.test.ts: ok');
