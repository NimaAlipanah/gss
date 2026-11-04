/**
 * یک‌بار اجرا روی flow_orchestrator: همان normalizeFlowSpecForPersistence که create/update هم استفاده می‌کنند.
 *
 * env: FLOW_ORCHESTRATOR_DB_* (مثل migrateDraftFlowSpecsInline)
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isDeepStrictEqual } from 'node:util';
import pg from 'pg';

import { normalizeFlowSpecForPersistence } from '../actions/flowSpec/flowSpecPersistence.js';
import { ruleSpecRepository, taskSpecRepository } from '../repositories/index.js';

type UnknownRecord = Record<string, unknown>;

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : {};
}

interface FlowRow {
  id: string;
  key: string;
  version: number;
  status: string;
  spec: UnknownRecord;
}

function buildPgDumpBackup(outFile: string, env: NodeJS.ProcessEnv): void {
  const args = [
    '-h',
    env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
    '-p',
    env.FLOW_ORCHESTRATOR_DB_PORT || '5432',
    '-U',
    env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
    '-d',
    env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
    '--data-only',
    '--column-inserts',
    '--table=flow_specs',
    '-f',
    outFile,
  ];

  const result = spawnSync('pg_dump', args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      PGPASSWORD: env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
    },
  });

  if (result.status !== 0) {
    throw new Error('pg_dump backup failed');
  }
}

async function main(): Promise<void> {
  const now = new Date();
  const ts = now.toISOString().replace(/[:.]/g, '-');
  const host = process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost';
  const port = parseInt(process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432', 10);
  const database = process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator';
  const user = process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres';
  const password = process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres';

  const backupDir = path.resolve(process.cwd(), '..', '..', '..', 'databases', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `flow_specs-backup-before-normalize-storage-${ts}.sql`);

  console.log(`Backup started: ${backupFile}`);
  buildPgDumpBackup(backupFile, {
    FLOW_ORCHESTRATOR_DB_HOST: host,
    FLOW_ORCHESTRATOR_DB_PORT: String(port),
    FLOW_ORCHESTRATOR_DB_NAME: database,
    FLOW_ORCHESTRATOR_DB_USER: user,
    FLOW_ORCHESTRATOR_DB_PASSWORD: password,
  });
  console.log('Backup completed.');

  const pool = new pg.Pool({ host, port, database, user, password });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const flowsRes = await client.query<FlowRow>(`
      SELECT id, key, version, status, spec
      FROM flow_specs
      ORDER BY key, version, status
    `);

    let updated = 0;
    for (const row of flowsRes.rows) {
      const before = toRecord(row.spec);
      if (!before.nodes || typeof before.nodes !== 'object') continue;

      const s4 = await normalizeFlowSpecForPersistence(before, {
        ruleSpecRepository,
        taskSpecRepository,
      });

      // jsonb/pg ترتیب کلیدها را تضمین نمی‌کند؛ stringify برای تشخیص «بدون تغییر» غیرقابل اعتماد است.
      if (isDeepStrictEqual(before, s4)) continue;

      await client.query(`UPDATE flow_specs SET spec = $2::jsonb, updated_at = NOW() WHERE id = $1`, [
        row.id,
        JSON.stringify(s4),
      ]);
      updated += 1;
      console.log(`Updated flow_specs ${row.key} v${row.version} (${row.status}) id=${row.id}`);
    }

    await client.query('COMMIT');
    console.log(`Done. Rows scanned: ${flowsRes.rows.length}, updated: ${updated}`);
    console.log(`Backup: ${backupFile}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
