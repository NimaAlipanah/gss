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

const NODE_ID_RENAMES: Record<string, string> = {
  w0_senjesh_entry: 'parent_senjesh_entry_form',
  w1_student_profile: 'parent_student_profile_form',
  w2_registration_track: 'parent_registration_track_form',
  w3_insurance_books: 'parent_insurance_books_form',
  w4_school_selection: 'parent_school_selection_form',
  w4b_shahed_scoring: 'parent_shahed_scoring_form',
  w5_postal_address: 'parent_postal_address_form',
  w6_supplementary: 'parent_supplementary_form',
  w7_preview: 'parent_preview_form',
  w8_shahed_ethical_charter: 'parent_shahed_ethical_charter_form',
  route_after_school: 'route_after_parent_school_selection',
  route_after_w7_preview: 'route_after_parent_preview',
};

const WIZARD_SORT_ORDER_BY_FORM_KEY: Record<string, number> = {
  'pre_registration.wizard_00_senjesh_entry': 0,
  'pre_registration.wizard_01_student_profile': 1,
  'pre_registration.wizard_02_registration_track': 2,
  'pre_registration.wizard_03_insurance_books': 3,
  'pre_registration.wizard_04_school_selection': 4,
  'pre_registration.wizard_04b_shahed_scoring': 5,
  'pre_registration.wizard_05_postal_address': 6,
  'pre_registration.wizard_06_supplementary': 7,
  'pre_registration.wizard_07_preview': 8,
  'pre_registration.wizard_08_shahed_ethical_charter': 9,
};

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : {};
}

function renameRef(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return NODE_ID_RENAMES[value] ?? value;
}

function rewriteNodeReferences(node: UnknownRecord): UnknownRecord {
  const out: UnknownRecord = { ...node };
  out.id = renameRef(out.id);
  out.next = renameRef(out.next);
  out.default = renameRef(out.default);

  if (Array.isArray(out.conditions)) {
    out.conditions = out.conditions.map((raw) => {
      const c = toRecord(raw);
      return {
        ...c,
        next: renameRef(c.next),
      };
    });
  }

  if (Array.isArray(out.branches)) {
    out.branches = out.branches.map((raw) => {
      const b = toRecord(raw);
      return {
        ...b,
        target: renameRef(b.target),
      };
    });
  }

  const config = toRecord(out.config);
  if (Object.keys(config).length > 0) {
    const nextConfig: UnknownRecord = {
      ...config,
      default: renameRef(config.default),
    };
    if (Array.isArray(config.conditions)) {
      nextConfig.conditions = config.conditions.map((raw) => {
        const c = toRecord(raw);
        return {
          ...c,
          next: renameRef(c.next),
        };
      });
    }
    out.config = nextConfig;
  }

  return out;
}

function enrichWizardMeta(node: UnknownRecord): UnknownRecord {
  if (node.type !== 'task.form') return node;
  const formKey = typeof node.formKey === 'string' ? node.formKey : '';
  const sortOrder = WIZARD_SORT_ORDER_BY_FORM_KEY[formKey];
  if (typeof sortOrder !== 'number') return node;

  const out: UnknownRecord = { ...node };
  if (typeof out.wizard_item !== 'boolean') out.wizard_item = true;
  if (typeof out.sort_order !== 'number') out.sort_order = sortOrder;
  return out;
}

function migratePreregWizardNodeIds(specInput: UnknownRecord): UnknownRecord {
  const spec = structuredClone(specInput);
  const sourceNodes = toRecord(spec.nodes);
  const migratedNodes: UnknownRecord = {};

  for (const [oldNodeId, rawNode] of Object.entries(sourceNodes)) {
    const newNodeId = NODE_ID_RENAMES[oldNodeId] ?? oldNodeId;
    const node = enrichWizardMeta(rewriteNodeReferences(toRecord(rawNode)));

    // If a newer key already exists, keep it and do not override.
    if (!(newNodeId in migratedNodes)) {
      migratedNodes[newNodeId] = {
        ...node,
        id: newNodeId,
      };
    }
  }

  const startNode = renameRef(spec.startNode);
  const endNodesRaw = Array.isArray(spec.endNodes) ? spec.endNodes : [];
  const endNodes = endNodesRaw.map((n) => renameRef(n));

  return {
    ...spec,
    startNode,
    endNodes,
    nodes: migratedNodes,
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
  const backupFile = path.join(backupDir, `flow_specs-backup-before-prereg-nodeid-rename-${ts}.sql`);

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

    const flowsRes = await client.query<DbRow>(`
      SELECT id, key, version, spec
      FROM flow_specs
      WHERE status = 'DRAFT'
        AND key LIKE 'pre_registration.%'
      ORDER BY key, version
    `);

    let updated = 0;
    for (const row of flowsRes.rows) {
      const before = row.spec as UnknownRecord;
      const after = migratePreregWizardNodeIds(before);
      if (JSON.stringify(before) === JSON.stringify(after)) continue;

      await client.query(
        `UPDATE flow_specs
         SET spec = $2::jsonb, updated_at = NOW()
         WHERE id = $1`,
        [row.id, JSON.stringify(after)]
      );
      updated += 1;
      console.log(`updated: ${row.key}@${row.version}`);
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
