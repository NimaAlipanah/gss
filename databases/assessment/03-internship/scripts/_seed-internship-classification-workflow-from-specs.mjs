#!/usr/bin/env node
/**
 * Seed فرم و فلو کلاس‌بندی (spec v6 / form v5) → flow_orchestrator
 * اجرا: node databases/assessment/03-internship/scripts/_seed-internship-classification-workflow-from-specs.mjs
 *
 * نسخه‌ها از JSON اسپک خوانده می‌شوند.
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
const FLOW_KEY = 'internship.classification.v1';
const FORM_KEY = 'internship.classification.form.v1';

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(specRoot, rel), 'utf8'));
}

function formSpecBody() {
  const doc = readJson('form-specs/internship.classification.form.v1.json');
  const spec = doc.spec ?? doc;
  return {
    key: doc.key,
    name: doc.name || doc.key,
    description: doc.description || null,
    version: Number(doc.version) || 5,
    spec: typeof spec === 'object' && (spec.sections || spec.formMode) ? spec : doc.spec,
  };
}

function flowSpecBody() {
  const doc = readJson('flow-specs/internship.classification.v1.json');
  const { flowFileName: _f, ...rest } = doc;
  return {
    key: doc.key,
    name: doc.name || doc.key,
    description: doc.description || null,
    version: Number(doc.version) || 6,
    spec: rest,
  };
}

async function main() {
  const form = formSpecBody();
  const flow = flowSpecBody();
  const formVersion = form.version;
  const flowVersion = flow.version;
  const createdBy = `seed:internship-classification-v${flowVersion}`;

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

  await db.query(
    `UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
     WHERE key = $1 AND workspace_id = $2 AND version < $3 AND status = 'PUBLISHED'`,
    [FORM_KEY, workspaceId, formVersion],
  );

  await db.query(
    `DELETE FROM flow_specs WHERE key = $1 AND version = $2 AND workspace_id = $3`,
    [FLOW_KEY, flowVersion, workspaceId],
  );
  await db.query(
    `DELETE FROM form_specs WHERE key = $1 AND version = $2 AND workspace_id = $3`,
    [FORM_KEY, formVersion, workspaceId],
  );

  await db.query(
    `INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
     VALUES (gen_random_uuid(), $1, $2, 'PUBLISHED', $3, $4, $5, $6::jsonb, $7, NOW(), NOW(), $8)`,
    [
      form.key,
      formVersion,
      form.name,
      form.description,
      DOMAIN,
      JSON.stringify(form.spec),
      createdBy,
      workspaceId,
    ],
  );
  console.log('form:', form.key, 'v' + formVersion);

  await db.query(
    `INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
     VALUES (gen_random_uuid(), $1, $2, 'PUBLISHED', $3, $4, $5, $6::jsonb, $7, NOW(), NOW(), $8)`,
    [
      flow.key,
      flowVersion,
      flow.name,
      flow.description,
      DOMAIN,
      JSON.stringify(flow.spec),
      createdBy,
      workspaceId,
    ],
  );
  console.log('flow:', flow.key, 'v' + flowVersion);

  await db.query('COMMIT');
  await db.end();
  console.log(`Done — internship classification flow v${flowVersion} + form v${formVersion} seeded.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
