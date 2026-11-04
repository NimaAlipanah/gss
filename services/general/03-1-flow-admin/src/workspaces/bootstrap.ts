import { query } from '../db/index.js';
import { DEFAULT_WORKSPACE_DESCRIPTION, DEFAULT_WORKSPACE_KEY, DEFAULT_WORKSPACE_NAME } from './constants.js';

type RowWithId = { id: string };

async function ensureColumn(table: string, definition: string) {
  await query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${definition}`);
}

async function ensureDefaultWorkspace(): Promise<string> {
  const existing = await query<RowWithId>('SELECT id FROM workspaces WHERE key = $1 LIMIT 1', [DEFAULT_WORKSPACE_KEY]);
  if (existing.rows[0]?.id) return existing.rows[0].id;

  const inserted = await query<RowWithId>(
    `INSERT INTO workspaces (key, name, description, is_default, is_active)
     VALUES ($1, $2, $3, TRUE, TRUE)
     RETURNING id`,
    [DEFAULT_WORKSPACE_KEY, DEFAULT_WORKSPACE_NAME, DEFAULT_WORKSPACE_DESCRIPTION]
  );
  return inserted.rows[0].id;
}

export async function bootstrapWorkspaces(): Promise<string> {
  await query(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      key VARCHAR(120) UNIQUE NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn('domains', 'workspace_id UUID');
  await ensureColumn('flow_specs', 'workspace_id UUID');
  await ensureColumn('form_specs', 'workspace_id UUID');
  await ensureColumn('rule_specs', 'workspace_id UUID');
  await ensureColumn('task_specs', 'workspace_id UUID');

  const defaultWorkspaceId = await ensureDefaultWorkspace();

  await query(`UPDATE workspaces SET is_default = CASE WHEN id = $1 THEN TRUE ELSE FALSE END`, [defaultWorkspaceId]);
  await query(`UPDATE domains SET workspace_id = $1 WHERE workspace_id IS NULL`, [defaultWorkspaceId]);
  await query(`UPDATE flow_specs SET workspace_id = $1 WHERE workspace_id IS NULL`, [defaultWorkspaceId]);
  await query(`UPDATE form_specs SET workspace_id = $1 WHERE workspace_id IS NULL`, [defaultWorkspaceId]);
  await query(`UPDATE rule_specs SET workspace_id = $1 WHERE workspace_id IS NULL`, [defaultWorkspaceId]);
  await query(`UPDATE task_specs SET workspace_id = $1 WHERE workspace_id IS NULL`, [defaultWorkspaceId]);

  await query('ALTER TABLE domains ALTER COLUMN workspace_id SET NOT NULL');
  await query('ALTER TABLE flow_specs ALTER COLUMN workspace_id SET NOT NULL');
  await query('ALTER TABLE form_specs ALTER COLUMN workspace_id SET NOT NULL');
  await query('ALTER TABLE rule_specs ALTER COLUMN workspace_id SET NOT NULL');
  await query('ALTER TABLE task_specs ALTER COLUMN workspace_id SET NOT NULL');

  return defaultWorkspaceId;
}
