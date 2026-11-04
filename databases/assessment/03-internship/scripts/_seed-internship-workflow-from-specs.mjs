#!/usr/bin/env node
/**
 * Seed فرم‌ها و فلو دامنه internship از specs/medu-apps/education/internship
 * اجرا: node databases/assessment/03-internship/scripts/_seed-internship-workflow-from-specs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../../../..');
const specRoot = path.join(root, 'specs/medu-apps/education/internship/runtime');

const db = new pg.Client({
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: Number(process.env.FLOW_ORCHESTRATOR_DB_PORT || 5432),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  user: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
});

const DOMAIN = 'internship';
const FLOW_KEY = 'internship.request.approval.v1';
const FLOW_VERSION = 2;

const FORM_FILES = [
  'form-specs/internship.course-type.select.form.v1.json',
  'form-specs/internship.permit.request.form.v1.json',
  'form-specs/internship.region.review.form.v1.json',
  'form-specs/internship.province.review.form.v1.json',
  'form-specs/internship.hq-expert.review.form.v1.json',
];

/** فرم‌های نسخهٔ قبلی — پس از seed آرشیو می‌شوند */
const OBSOLETE_FORM_KEYS = [
  'internship.request.entry.form.v1',
  'internship.request.confirm.form.v1',
  'internship.hq-manager.review.form.v1',
];

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(specRoot, rel), 'utf8'));
}

function formSpecBody(file) {
  const doc = readJson(file);
  const spec = doc.spec ?? doc;
  return {
    key: doc.key,
    name: doc.name || doc.key,
    description: doc.description || null,
    spec: typeof spec === 'object' && spec.sections ? spec : doc.spec,
  };
}

function flowSpecBody() {
  const doc = readJson('flow-specs/internship.request.approval.v1.json');
  const { flowFileName: _f, ...rest } = doc;
  return {
    key: doc.key,
    name: doc.name || doc.key,
    description: doc.description || null,
    spec: rest,
  };
}

async function main() {
  await db.connect();
  const ws = await db.query(
    `SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1`
  );
  if (!ws.rows[0]) throw new Error('workspace ministry-of-education not found');
  const workspaceId = ws.rows[0].id;

  await db.query('BEGIN');

  for (const key of OBSOLETE_FORM_KEYS) {
    await db.query(
      `UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
       WHERE key = $1 AND workspace_id = $2 AND status != 'ARCHIVED'`,
      [key, workspaceId]
    );
  }

  for (const f of FORM_FILES) {
    const { key, name, description, spec } = formSpecBody(f);
    await db.query(
      `DELETE FROM form_specs WHERE key = $1 AND workspace_id = $2`,
      [key, workspaceId]
    );
    await db.query(
      `INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
       VALUES (gen_random_uuid(), $1, 1, 'PUBLISHED', $2, $3, $4, $5::jsonb, 'seed:internship-specs', NOW(), NOW(), $6)`,
      [key, name, description, DOMAIN, JSON.stringify(spec), workspaceId]
    );
    console.log('form:', key);
  }

  const flow = flowSpecBody();
  await db.query(
    `DELETE FROM flow_specs WHERE key = $1 AND workspace_id = $2`,
    [FLOW_KEY, workspaceId]
  );
  await db.query(
    `INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
     VALUES (gen_random_uuid(), $1, $2, 'PUBLISHED', $3, $4, $5, $6::jsonb, 'seed:internship-specs', NOW(), NOW(), $7)`,
    [
      flow.key,
      FLOW_VERSION,
      flow.name,
      flow.description,
      DOMAIN,
      JSON.stringify(flow.spec),
      workspaceId,
    ]
  );
  console.log('flow:', flow.key, 'v' + FLOW_VERSION);

  await db.query('COMMIT');
  await db.end();
  console.log('Done — internship permit flow seeded.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
