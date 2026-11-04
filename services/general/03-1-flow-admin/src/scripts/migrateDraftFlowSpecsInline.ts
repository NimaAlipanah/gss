import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import pg from 'pg';

type UnknownRecord = Record<string, unknown>;

interface DbRow {
  id: string;
  key: string;
  version: number;
  spec: UnknownRecord;
}

interface RuleRow {
  key: string;
  version: number;
  name: string | null;
  description: string | null;
  spec: UnknownRecord;
}

interface TaskRow {
  key: string;
  version: number;
  name: string | null;
  description: string | null;
  task_type: string;
  spec: UnknownRecord;
}

interface InlineRuleSpec {
  key?: string;
  version?: number;
  name?: string | null;
  description?: string | null;
  spec: UnknownRecord;
}

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' ? (value as UnknownRecord) : {};
}

function normalizeRuleKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => String(v ?? '').trim())
    .filter(Boolean);
}

function normalizeInlineRules(raw: unknown): InlineRuleSpec[] {
  if (!Array.isArray(raw)) return [];
  const out: InlineRuleSpec[] = [];
  for (const row of raw) {
    const r = toRecord(row);
    const specRaw = r.spec;
    if (!specRaw || typeof specRaw !== 'object' || Array.isArray(specRaw)) continue;
    out.push({
      key: typeof r.key === 'string' ? r.key : undefined,
      version: typeof r.version === 'number' ? r.version : undefined,
      name: typeof r.name === 'string' || r.name === null ? (r.name as string | null) : undefined,
      description:
        typeof r.description === 'string' || r.description === null
          ? (r.description as string | null)
          : undefined,
      spec: specRaw as UnknownRecord,
    });
  }
  return out;
}

function materializeFlowSpecRefs(
  specInput: UnknownRecord,
  publishedRuleByKey: Map<string, RuleRow>,
  publishedTaskByKey: Map<string, TaskRow>
): UnknownRecord {
  const spec = structuredClone(specInput);
  const sourceNodes = toRecord(spec.nodes);
  const nextNodes: UnknownRecord = { ...sourceNodes };

  // Resolve legacy taskKey -> inline node config.
  for (const [nodeId, nodeValue] of Object.entries(sourceNodes)) {
    const node = toRecord(nodeValue);
    const taskKey = String(node.taskKey ?? '').trim();
    if (!taskKey) continue;
    const task = publishedTaskByKey.get(taskKey);
    if (!task) continue;

    const taskSpec = toRecord(task.spec);
    const nodeConfig = toRecord(node.config);
    const nodeType = String(node.type ?? '');
    const taskType = String(task.task_type ?? '');
    const resolvedType = nodeType || taskType;

    nextNodes[nodeId] = {
      ...node,
      type: resolvedType || nodeType,
      name: (typeof node.name === 'string' && node.name.trim()) ? node.name : task.name,
      description:
        (typeof node.description === 'string' && node.description.trim()) ? node.description : task.description,
      config: {
        ...taskSpec,
        ...nodeConfig,
      },
    };
  }

  // Resolve task.rules ruleKeys -> config.rules inline.
  const nodes = toRecord(nextNodes);
  for (const [nodeId, nodeValue] of Object.entries(nodes)) {
    const node = toRecord(nodeValue);
    if (node.type !== 'task.rules') continue;

    const config = toRecord(node.config);
    const inlineExisting = normalizeInlineRules(config.rules);
    const byKey = new Map<string, InlineRuleSpec>();

    for (const inlineRule of inlineExisting) {
      if (inlineRule.key) byKey.set(inlineRule.key, inlineRule);
    }

    for (const k of normalizeRuleKeys(config.ruleKeys)) {
      const published = publishedRuleByKey.get(k);
      if (!published) continue;
      byKey.set(k, {
        key: published.key,
        version: published.version,
        name: published.name,
        description: published.description,
        spec: toRecord(published.spec),
      });
    }

    const mergedInlineRules: InlineRuleSpec[] = [
      ...inlineExisting.filter((r) => !r.key),
      ...Array.from(byKey.values()),
    ];

    nextNodes[nodeId] = {
      ...node,
      config: {
        ...config,
        rules: mergedInlineRules,
      },
    };
  }

  return {
    ...spec,
    nodes: nextNodes,
  };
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
  const backupFile = path.join(backupDir, `flow_specs-backup-before-inline-migration-${ts}.sql`);

  console.log(`Backup started: ${backupFile}`);
  buildPgDumpBackup(backupFile, {
    FLOW_ORCHESTRATOR_DB_HOST: host,
    FLOW_ORCHESTRATOR_DB_PORT: String(port),
    FLOW_ORCHESTRATOR_DB_NAME: database,
    FLOW_ORCHESTRATOR_DB_USER: user,
    FLOW_ORCHESTRATOR_DB_PASSWORD: password,
  });
  console.log('Backup completed.');

  const pool = new pg.Pool({
    host,
    port,
    database,
    user,
    password,
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const rulesRes = await client.query<RuleRow>(`
      SELECT DISTINCT ON (key) key, version, name, description, spec
      FROM rule_specs
      WHERE status = 'PUBLISHED'
      ORDER BY key, version DESC
    `);
    const tasksRes = await client.query<TaskRow>(`
      SELECT DISTINCT ON (key) key, version, name, description, task_type, spec
      FROM task_specs
      WHERE status = 'PUBLISHED'
      ORDER BY key, version DESC
    `);
    const flowsRes = await client.query<DbRow>(`
      SELECT id, key, version, spec
      FROM flow_specs
      WHERE status = 'DRAFT'
      ORDER BY key, version
    `);

    const publishedRuleByKey = new Map<string, RuleRow>(rulesRes.rows.map((r) => [r.key, r]));
    const publishedTaskByKey = new Map<string, TaskRow>(tasksRes.rows.map((t) => [t.key, t]));

    let updated = 0;
    for (const row of flowsRes.rows) {
      const before = row.spec as UnknownRecord;
      const after = materializeFlowSpecRefs(before, publishedRuleByKey, publishedTaskByKey);
      if (JSON.stringify(before) === JSON.stringify(after)) continue;
      await client.query(
        `UPDATE flow_specs
         SET spec = $2::jsonb, updated_at = NOW()
         WHERE id = $1`,
        [row.id, JSON.stringify(after)]
      );
      updated += 1;
    }

    await client.query('COMMIT');
    console.log(`Migration completed. Draft flows scanned: ${flowsRes.rows.length}, updated: ${updated}`);
    console.log(`Backup file: ${backupFile}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

