/**
 * پس از اعمال تغییرات روی flow_orchestrator (جدول‌های form_specs, flow_specs, rule_specs, task_specs)،
 * این اسکریپت همان ردیف‌ها را به‌صورت JSON در `databases/specs/` می‌نویسد تا نسخهٔ بک‌آپ در ریپو با DB یکی باشد.
 *
 * اجرا از روت مونورپو:
 *   pnpm --filter flow-runtime run export-specs-backup
 *
 * متغیرهای محیطی (مثل export-seed):
 *   FLOW_ORCHESTRATOR_DB_HOST, FLOW_ORCHESTRATOR_DB_PORT, FLOW_ORCHESTRATOR_DB_NAME,
 *   FLOW_ORCHESTRATOR_DB_USER, FLOW_ORCHESTRATOR_DB_PASSWORD
 *
 * اختیاری — فقط یک workspace:
 *   EXPORT_SPECS_WORKSPACE_ID=<uuid> pnpm --filter flow-runtime run export-specs-backup
 */

import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: parseInt(process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432', 10),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  user: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
});

const REPO_SPECS_ROOT = join(process.cwd(), '..', '..', '..', 'databases', 'specs');

const TABLES: { table: string; subdir: string }[] = [
  { table: 'form_specs', subdir: 'form' },
  { table: 'flow_specs', subdir: 'flow' },
  { table: 'rule_specs', subdir: 'rules' },
  { table: 'task_specs', subdir: 'task' },
];

function jsonStringifyStable(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

async function tableHasColumn(client: pg.PoolClient, table: string, column: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2 LIMIT 1`,
    [table, column],
  );
  return r.rowCount != null && r.rowCount > 0;
}

async function exportTable(client: pg.PoolClient, table: string, subdir: string, workspaceId: string | null) {
  const dir = join(REPO_SPECS_ROOT, subdir);
  mkdirSync(dir, { recursive: true });

  const hasWs = await tableHasColumn(client, table, 'workspace_id');
  let sql = `SELECT * FROM ${table}`;
  const params: string[] = [];
  if (workspaceId && hasWs) {
    sql += ' WHERE workspace_id = $1';
    params.push(workspaceId);
  }
  sql += ' ORDER BY key, version';

  const res = await client.query(sql, params.length ? params : undefined);
  let n = 0;
  for (const row of res.rows as Record<string, unknown>[]) {
    const id = row.id;
    if (typeof id !== 'string' || !id) continue;
    const path = join(dir, `${id}.json`);
    writeFileSync(path, jsonStringifyStable(row), 'utf8');
    n += 1;
  }
  console.log(`[export-specs-backup] ${table} -> ${subdir}/ (${n} files)`);
}

async function main() {
  const workspaceId = (process.env.EXPORT_SPECS_WORKSPACE_ID || '').trim() || null;
  if (workspaceId) {
    console.log(`[export-specs-backup] filtering workspace_id = ${workspaceId}`);
  } else {
    console.log('[export-specs-backup] exporting all rows (no EXPORT_SPECS_WORKSPACE_ID)');
  }

  const client = await pool.connect();
  try {
    for (const { table, subdir } of TABLES) {
      try {
        await exportTable(client, table, subdir, workspaceId);
      } catch (e) {
        console.error(`[export-specs-backup] skip ${table}:`, (e as Error).message);
      }
    }
    console.log(`[export-specs-backup] done -> ${REPO_SPECS_ROOT}`);
  } finally {
    client.release();
    await pool.end();
  }
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
