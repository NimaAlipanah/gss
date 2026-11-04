#!/usr/bin/env node

/**

 * Generates databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql

 * from specs/medu-apps/education/internship/runtime JSON files.

 *

 * Usage: node scripts/generate-internship-location-seed.mjs

 */

import fs from 'node:fs';

import path from 'node:path';

import { fileURLToPath } from 'node:url';



const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROOT = path.resolve(__dirname, '..');

const SPEC_ROOT = path.join(ROOT, 'specs/medu-apps/education/internship/runtime');



function readJson(relPath) {

  return JSON.parse(fs.readFileSync(path.join(SPEC_ROOT, relPath), 'utf8'));

}



function sqlQuote(tag, content) {

  const safeTag = tag.replace(/[^a-zA-Z0-9_]/g, '_');

  return `$${safeTag}$${content}$${safeTag}$`;

}



function formInsert(form) {

  const specJson = JSON.stringify(form.spec);

  const tag = form.key.replace(/\./g, '_');

  return `

DELETE FROM form_specs WHERE key = '${form.key}'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

VALUES (

  gen_random_uuid(),

  '${form.key}',

  1,

  'PUBLISHED',

  ${sqlQuote(`${tag}_name`, form.name)},

  ${sqlQuote(`${tag}_desc`, form.description || '')},

  'internship',

  ${sqlQuote(`${tag}_spec`, specJson)}::jsonb,

  'seed:internship-location-specs',

  NOW(),

  NOW(),

  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

);`;

}



const forms = [

  readJson('form-specs/internship.location.registration.form.v1.json'),

  readJson('form-specs/internship.location.manager.review.form.v1.json'),

];



const flowFile = readJson('flow-specs/internship.location.registration.v1.json');

const flowSpecJson = JSON.stringify(flowFile);

const flowName = flowFile.name;

const flowDesc = flowFile.description;

const flowVersion = flowFile.version || 1;



const archivedFormKeys = [

  'internship.location.supervisor.bank-review.form.v1',

  'internship.location.supervisor.verification.form.v1',

];



const archiveFormsSql = archivedFormKeys.map(function (key) {

  return `UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()

WHERE key = '${key}'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

  AND status != 'ARCHIVED';`;

}).join('\n');



const sql = `-- Seed: Internship location registration workflow (flow_orchestrator)

-- دامنه internship — ثبت دستی + بررسی مدیر (تایید / بازگشت جهت اصلاح)

-- اجرا:

--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql

--

-- پیش‌نیاز: workspace «ministry-of-education» و دامنه internship از seed-workflow-internship.sql

--

-- محتوا:

--   forms: internship.location.registration.form.v1, internship.location.manager.review.form.v1

--   flow: internship.location.registration.v1 v${flowVersion}

--   تولید خودکار: node scripts/generate-internship-location-seed.mjs



BEGIN;



-- ── 1) Form specs (PUBLISHED) ───────────────────────────────

${forms.map(formInsert).join('\n')}



-- ── 2) آرشیو فرم‌های منسوخ (بانک / بازدید در این فلو) ─────

${archiveFormsSql}



-- ── 3) Flow spec (PUBLISHED v${flowVersion}) ─────────────────

DELETE FROM flow_specs WHERE key = 'internship.location.registration.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

VALUES (

  gen_random_uuid(),

  'internship.location.registration.v1',

  ${flowVersion},

  'PUBLISHED',

  ${sqlQuote('flow_name', flowName)},

  ${sqlQuote('flow_desc', flowDesc)},

  'internship',

  ${sqlQuote('flow_spec', flowSpecJson)}::jsonb,

  'seed:internship-location-specs',

  NOW(),

  NOW(),

  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

);



-- ── 4) Flow-monitor alias (getByKey(flow_key) in 04-mf-flow-monitor) ──

DELETE FROM form_specs WHERE key = 'internship.location.registration.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

SELECT

  gen_random_uuid(),

  'internship.location.registration.v1',

  1,

  'PUBLISHED',

  fs.name,

  COALESCE(fs.description, '') || ' (alias: flow-monitor reads form by flow_key)',

  fs.domain,

  fs.spec,

  'seed:internship-location-flow-monitor-alias',

  NOW(),

  NOW(),

  fs.workspace_id

FROM form_specs fs

WHERE fs.key = 'internship.location.registration.form.v1'

  AND fs.status = 'PUBLISHED'

  AND fs.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

ORDER BY fs.version DESC

LIMIT 1;



COMMIT;



-- ── تأیید ─────────────────────────────────────────────────

-- SELECT key, version, status, name FROM flow_specs WHERE key = 'internship.location.registration.v1';

-- SELECT key, version, status FROM form_specs WHERE key LIKE 'internship.location.%' ORDER BY key;

`;



const outPath = process.env.OUT_PATH
  ? path.resolve(ROOT, process.env.OUT_PATH)
  : path.join(ROOT, 'databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql');

fs.writeFileSync(outPath, sql, 'utf8');

console.log('Wrote', outPath);

