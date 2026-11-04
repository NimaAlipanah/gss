#!/usr/bin/env node
/**
 * Generates grade-submission flow seed under
 *   databases/assessment/03-internship/flow-data/
 *
 * Usage: node scripts/generate-internship-grade-submission-seed.mjs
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

function formSpecBody(key, rel) {
  const doc = readJson(rel);
  const spec = doc.spec ?? doc;
  return {
    key: doc.key || key,
    name: doc.name || doc.key,
    description: doc.description || '',
    version: Number(doc.version) || 1,
    specJson: JSON.stringify(typeof spec === 'object' ? spec : doc.spec),
  };
}

function flowSpecBody() {
  const doc = readJson('flow-specs/internship.grade.submission.v1.json');
  const { flowFileName: _f, ...rest } = doc;
  return {
    key: doc.key,
    name: doc.name || doc.key,
    description: doc.description || '',
    version: Number(doc.version) || 1,
    specJson: JSON.stringify(rest),
  };
}

const entryForm = formSpecBody(
  'internship.grade.entry.form.v1',
  'form-specs/internship.grade.entry.form.v1.json',
);
const managerForm = formSpecBody(
  'internship.grade.manager.review.form.v1',
  'form-specs/internship.grade.manager.review.form.v1.json',
);
const flow = flowSpecBody();

const FLOW_KEY = flow.key;
const FLOW_VERSION = flow.version;
const DOMAIN = 'internship';
const CREATED_BY = `seed:internship-grade-submission-v${FLOW_VERSION}`;
const ws = `(SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)`;

function formInsertBlock(form, tagPrefix) {
  return `-- فرم ${form.key}
DELETE FROM form_specs
WHERE key = '${form.key}'
  AND version = ${form.version}
  AND workspace_id = ${ws};

INSERT INTO form_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  '${form.key}',
  ${form.version},
  'PUBLISHED',
  ${sqlQuote(`${tagPrefix}_name`, form.name)},
  ${sqlQuote(`${tagPrefix}_desc`, form.description)},
  '${DOMAIN}',
  ${sqlQuote(`${tagPrefix}_spec`, form.specJson)}::jsonb,
  '${CREATED_BY}',
  NOW(),
  NOW(),
  ${ws}
);`;
}

const sql = `-- Seed: Internship grade-submission workflow v${FLOW_VERSION} (flow_orchestrator)
--
-- منبع حقیقت:
--   specs/medu-apps/education/internship/runtime/flow-specs/internship.grade.submission.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/internship.grade.entry.form.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/internship.grade.manager.review.form.v1.json
--
-- تولید خودکار:
--   node scripts/generate-internship-grade-submission-seed.mjs
--
-- اجرا (dev):
--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/03-internship/flow-data/internship-seed-grade-submission-flow-v${FLOW_VERSION}.sql
--   یا: node databases/assessment/03-internship/scripts/_seed-internship-grade-submission-workflow-from-specs.mjs
--
-- نتیجه:
--   flow: ${FLOW_KEY} v${FLOW_VERSION} (PUBLISHED)
--   form: ${entryForm.key} v${entryForm.version} (PUBLISHED)
--   form: ${managerForm.key} v${managerForm.version} (PUBLISHED)

BEGIN;

UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${FLOW_KEY}'
  AND workspace_id = ${ws}
  AND version < ${FLOW_VERSION}
  AND status = 'PUBLISHED';

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key IN ('${entryForm.key}', '${managerForm.key}')
  AND workspace_id = ${ws}
  AND version < GREATEST(${entryForm.version}, ${managerForm.version})
  AND status = 'PUBLISHED';

${formInsertBlock(entryForm, 'internship_grade_entry_form_v1')}

${formInsertBlock(managerForm, 'internship_grade_manager_review_form_v1')}

DELETE FROM flow_specs
WHERE key = '${FLOW_KEY}'
  AND version = ${FLOW_VERSION}
  AND workspace_id = ${ws};

INSERT INTO flow_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  '${FLOW_KEY}',
  ${FLOW_VERSION},
  'PUBLISHED',
  ${sqlQuote('internship_grade_submission_flow_v1_name', flow.name)},
  ${sqlQuote('internship_grade_submission_flow_v1_desc', flow.description)},
  '${DOMAIN}',
  ${sqlQuote('internship_grade_submission_flow_v1_spec', flow.specJson)}::jsonb,
  '${CREATED_BY}',
  NOW(),
  NOW(),
  ${ws}
);

COMMIT;
`;

const FLOW_DIR = path.join(ROOT, 'databases/assessment/03-internship/flow-data');
const outPrimary = path.join(FLOW_DIR, `internship-seed-grade-submission-flow-v${FLOW_VERSION}.sql`);
const outAlias = path.join(FLOW_DIR, 'seed-workflow-internship-grade-submission.sql');

fs.mkdirSync(FLOW_DIR, { recursive: true });
fs.writeFileSync(outPrimary, sql, 'utf8');
fs.writeFileSync(outAlias, sql, 'utf8');

console.log(`wrote ${path.relative(ROOT, outPrimary)}`);
console.log(`wrote ${path.relative(ROOT, outAlias)}`);
console.log(
  `flow ${FLOW_KEY} v${FLOW_VERSION}, forms ${entryForm.key} v${entryForm.version}, ${managerForm.key} v${managerForm.version}`,
);
