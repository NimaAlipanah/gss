#!/usr/bin/env node
/**
 * Export published classification flow/form specs from flow_orchestrator → specs folder (UTF-8).
 * Usage: node scripts/export-classification-specs-from-db.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const specRoot = path.join(root, 'specs/medu-apps/education/internship/runtime');

const db = new pg.Client({
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: Number(process.env.FLOW_ORCHESTRATOR_DB_PORT || 5432),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  user: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
});

async function main() {
  await db.connect();
  const flowR = await db.query(
    `SELECT spec FROM flow_specs WHERE key = 'internship.classification.v1' AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1`,
  );
  const formR = await db.query(
    `SELECT name, description, spec FROM form_specs WHERE key = 'internship.classification.form.v1' AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1`,
  );
  if (!flowR.rows[0]) throw new Error('classification flow not found in DB');
  if (!formR.rows[0]) throw new Error('classification form not found in DB');

  const formRow = formR.rows[0];
  const formDoc = {
    key: 'internship.classification.form.v1',
    name: formRow.name,
    description: formRow.description || '',
    domain: 'internship',
    version: 1,
    spec: formRow.spec,
  };

  fs.writeFileSync(
    path.join(specRoot, 'form-specs/internship.classification.form.v1.json'),
    JSON.stringify(formDoc, null, 2) + '\n',
    'utf8',
  );
  console.log('wrote form spec');

  // flow base exported separately — merged file is maintained in repo
  fs.writeFileSync(
    path.join(root, '.tmp-f06-flow-base.json'),
    JSON.stringify(flowR.rows[0].spec, null, 2),
    'utf8',
  );
  console.log('wrote .tmp-f06-flow-base.json');
  await db.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
