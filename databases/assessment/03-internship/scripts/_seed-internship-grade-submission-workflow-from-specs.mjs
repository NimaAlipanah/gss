#!/usr/bin/env node
/**
 * Seed فرم و فلو ثبت نمره از اسپک → flow_orchestrator
 *
 * قبل از اجرا (بعد از هر تغییر اسپک):
 *   node scripts/generate-internship-grade-submission-seed.mjs
 *
 * اجرا:
 *   node databases/assessment/03-internship/scripts/_seed-internship-grade-submission-workflow-from-specs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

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
const FLOW_KEY = 'internship.grade.submission.v1';
const FORM_KEYS = [
  'internship.grade.entry.form.v1',
  'internship.grade.manager.review.form.v1',
];

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(specRoot, rel), 'utf8'));
}

function formSpecBody(key, rel) {
  const doc = readJson(rel);
  const spec = doc.spec ?? doc;
  return {
    key: doc.key || key,
    name: doc.name || doc.key,
    description: doc.description || null,
    version: Number(doc.version) || 1,
    spec: typeof spec === 'object' ? spec : doc.spec,
  };
}

function flowSpecBody() {
  const doc = readJson('flow-specs/internship.grade.submission.v1.json');
  const { flowFileName: _f, ...rest } = doc;
  return {
    key: doc.key,
    name: doc.name || doc.key,
    description: doc.description || null,
    version: Number(doc.version) || 1,
    spec: rest,
  };
}

async function upsertForm(form, workspaceId, createdBy) {
  await db.query(
    `UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
     WHERE key = $1 AND workspace_id = $2 AND version < $3 AND status = 'PUBLISHED'`,
    [form.key, workspaceId, form.version],
  );
  await db.query(`DELETE FROM form_specs WHERE key = $1 AND version = $2 AND workspace_id = $3`, [
    form.key,
    form.version,
    workspaceId,
  ]);
  await db.query(
    `INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
     VALUES (gen_random_uuid(), $1, $2, 'PUBLISHED', $3, $4, $5, $6::jsonb, $7, NOW(), NOW(), $8)`,
    [form.key, form.version, form.name, form.description, DOMAIN, JSON.stringify(form.spec), createdBy, workspaceId],
  );
  console.log('form:', form.key, 'v' + form.version);
}

async function main() {
  const gen = spawnSync(process.execPath, [path.join(root, 'scripts/generate-internship-grade-submission-seed.mjs')], {
    stdio: 'inherit',
    cwd: root,
  });
  if (gen.status !== 0) {
    throw new Error('generate-internship-grade-submission-seed.mjs failed — SQL seed not updated');
  }

  const flow = flowSpecBody();
  const entryForm = formSpecBody(FORM_KEYS[0], 'form-specs/internship.grade.entry.form.v1.json');
  const managerForm = formSpecBody(FORM_KEYS[1], 'form-specs/internship.grade.manager.review.form.v1.json');
  const flowVersion = flow.version;
  const createdBy = `seed:internship-grade-submission-v${flowVersion}`;

  await db.connect();
  const ws = await db.query(`SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1`);
  if (!ws.rows[0]) throw new Error('workspace ministry-of-education not found');
  const workspaceId = ws.rows[0].id;

  await db.query('BEGIN');

  await db.query(
    `UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
     WHERE key = $1 AND workspace_id = $2 AND version < $3 AND status = 'PUBLISHED'`,
    [FLOW_KEY, workspaceId, flowVersion],
  );

  await db.query(`DELETE FROM flow_specs WHERE key = $1 AND version = $2 AND workspace_id = $3`, [
    FLOW_KEY,
    flowVersion,
    workspaceId,
  ]);

  await upsertForm(entryForm, workspaceId, createdBy);
  await upsertForm(managerForm, workspaceId, createdBy);

  await db.query(
    `INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
     VALUES (gen_random_uuid(), $1, $2, 'PUBLISHED', $3, $4, $5, $6::jsonb, $7, NOW(), NOW(), $8)`,
    [flow.key, flowVersion, flow.name, flow.description, DOMAIN, JSON.stringify(flow.spec), createdBy, workspaceId],
  );
  console.log('flow:', flow.key, 'v' + flowVersion);

  await db.query('COMMIT');
  console.log(`[seed] ${FLOW_KEY} v${flowVersion} + forms published`);
  await db.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
