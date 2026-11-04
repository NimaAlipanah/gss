/**
 * Export آخرین ورژن فلوها، فرم‌ها، قوانین، تسک‌ها و همهٔ دامین‌ها
 * از دیتابیس flow_orchestrator به یک فایل SQL برای بازسازی/seed.
 *
 * اجرا: از روت پروژه: pnpm --filter flow-runtime run export-seed
 * خروجی: scripts/flow-orchestrator-seed.sql
 */

import 'dotenv/config';
import pg from 'pg';
import { writeFileSync } from 'fs';
import { join } from 'path';

const pool = new pg.Pool({
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: parseInt(process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432'),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  user: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
});

function escapeSql(val: unknown): string {
  if (val == null) return 'NULL';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return String(val);
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (typeof val === 'object') return "'" + JSON.stringify(val).replace(/'/g, "''") + "'::jsonb";
  return "'" + String(val).replace(/'/g, "''") + "'";
}

function insertStatements(table: string, columns: string[], rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return `-- ${table}: no rows\n`;
  const cols = columns.join(', ');
  const values = rows
    .map(
      (row) =>
        '(' +
        columns.map((c) => escapeSql(row[c])).join(', ') +
        ')'
    )
    .join(',\n  ');
  return `INSERT INTO ${table} (${cols}) VALUES\n  ${values};\n\n`;
}

async function main() {
  const outPath = join(process.cwd(), '..', '..', '..', 'scripts', 'flow-orchestrator-seed.sql'); // flow-runtime -> repo root
  const lines: string[] = [
    '-- ============================================================\n',
    '-- دیتای seed برای flow_orchestrator\n',
    '-- شامل: domains، آخرین ورژن flow_specs, form_specs, rule_specs, task_specs\n',
    '-- تولید: pnpm --filter flow-runtime run export-seed\n',
    '-- ============================================================\n',
    '\n',
  ];

  try {
    // 1) domains — همه (اگر جدول وجود نداشت نادیده گرفته می‌شود)
    let domainsRes: pg.QueryResult;
    try {
      domainsRes = await pool.query('SELECT * FROM domains ORDER BY id');
    } catch (e) {
      domainsRes = { rows: [], fields: [] } as pg.QueryResult;
      lines.push('-- جدول domains وجود ندارد یا خالی است؛ در صورت نیاز آن را در flow-admin ایجاد کنید.\n\n');
    }
    if (domainsRes.rows.length > 0) {
      const domainColumns = domainsRes.fields!.map((f) => f.name);
      lines.push(insertStatements('domains', domainColumns, domainsRes.rows as Record<string, unknown>[]));
    }

    // 2) flow_specs — آخرین ورژن هر key
    const flowRes = await pool.query(`
      SELECT * FROM (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY key ORDER BY version DESC) AS rn
        FROM flow_specs
      ) t WHERE rn = 1 ORDER BY key
    `);
    const flowColumns = flowRes.fields.filter((f) => f.name !== 'rn').map((f) => f.name);
    const flowRows = (flowRes.rows as Record<string, unknown>[]).map((r) => {
      const { rn, ...rest } = r;
      return rest;
    });
    lines.push(insertStatements('flow_specs', flowColumns, flowRows));

    // 3) form_specs — آخرین ورژن هر key
    const formRes = await pool.query(`
      SELECT * FROM (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY key ORDER BY version DESC) AS rn
        FROM form_specs
      ) t WHERE rn = 1 ORDER BY key
    `);
    const formColumns = formRes.fields.filter((f) => f.name !== 'rn').map((f) => f.name);
    const formRows = (formRes.rows as Record<string, unknown>[]).map((r) => {
      const { rn, ...rest } = r;
      return rest;
    });
    lines.push(insertStatements('form_specs', formColumns, formRows));

    // 4) rule_specs — آخرین ورژن هر key
    const ruleRes = await pool.query(`
      SELECT * FROM (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY key ORDER BY version DESC) AS rn
        FROM rule_specs
      ) t WHERE rn = 1 ORDER BY key
    `);
    const ruleColumns = ruleRes.fields.filter((f) => f.name !== 'rn').map((f) => f.name);
    const ruleRows = (ruleRes.rows as Record<string, unknown>[]).map((r) => {
      const { rn, ...rest } = r;
      return rest;
    });
    lines.push(insertStatements('rule_specs', ruleColumns, ruleRows));

    // 5) task_specs — آخرین ورژن هر key
    const taskRes = await pool.query(`
      SELECT * FROM (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY key ORDER BY version DESC) AS rn
        FROM task_specs
      ) t WHERE rn = 1 ORDER BY key
    `);
    const taskColumns = taskRes.fields.filter((f) => f.name !== 'rn').map((f) => f.name);
    const taskRows = (taskRes.rows as Record<string, unknown>[]).map((r) => {
      const { rn, ...rest } = r;
      return rest;
    });
    lines.push(insertStatements('task_specs', taskColumns, taskRows));

    writeFileSync(outPath, lines.join(''), 'utf8');
    console.log('Exported to', outPath);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
